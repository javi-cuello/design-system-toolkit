#!/usr/bin/env node
// tools/component-contract/to-markup.mjs: a contract as markup, React and a web component, its parity mapping and
// stories, held to knowledge/code/react.md and knowledge/code/web-components.md on the contract editor's sample library
// and on contracts written here to break it. The web components are rendered in Chrome with to-code's sheet at every
// combination their contracts draw, pointer states forced: each part is there exactly where the contract draws it,
// and styled as it draws it. The Kirby snippets are linted and rendered by PHP and held to the web components' trees at
// those combinations, so the sweep's proof is theirs too.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { toReact, toElement, toSnippet, toGallery, toParity, toStories, partsOf, propsOf, filesFor, namingFault, partSelector, storyIdOf, storybookOf, BANNER, DOM, unexposed, swapKeysOf, insideOf, glyphKeys, ringKeys, unsaidOf, unsaidIn, requiredIn, givenOf, swappedIn, heldByKey, keysStated, ORIGINS, originsOf } from './to-markup.mjs';
import { elementsOf, argsOf, callerNamesOf, PHP, JS, ICONS } from './to-markup-props.mjs';
import * as WHEN from './to-markup-when.mjs';
import { clashSaid, FRAMEWORK_NAMES, VOID } from '../shared/web-names.mjs';
import { siteFiles } from './site.mjs';
import { autoLined, autoLinedLibrary, autoLines } from './line-box.mjs';
import { face, wrap } from './fixtures/face.mjs';
import { serveSite } from './served.mjs';
import { plan } from './to-figma.mjs';
import { codeFigma, axisValueOf, axisDefault, mappingArgs, carries } from './from-code.mjs';
import { combinations, toCss, namer, drawn, entryOf, sampleSelector, HOUSE, BASE as BASE_CSS } from './to-code.mjs';
import { createRequire } from 'node:module';
import { expand, variantDefaults, foreignOpened, openForeign } from './layers.mjs';
import { uncommented } from './css.mjs';
import { cssName } from '../tokens/names.mjs';
import { findChrome, launch, newPage, attach, navigate, forceState } from '../shared/cdp.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const throws = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
const SAMPLE = fileURLToPath(new URL('../contract-editor/sample', import.meta.url));
const DIR = path.join(SAMPLE, 'components');
const folders = fs.readdirSync(DIR).filter((f) => fs.existsSync(path.join(DIR, f, 'contract.json'))).sort();
// (each under the house's settings, recorded as officials(where).of records a library it reads, with the range each of the
// sample's number tokens takes, as librarySettingsFor gives a project's: tokenRange)
const PROJECTS = createRequire(import.meta.url)('../snapshot/projects.cjs');
// (and what the sample's library says of its own conventions, as a project's audit-settings would: its Button a <button>,
// Selected its checked state, Placeholder and Value a text entry's; never taken by the names, S2 NG-b)
const SAID = { elements: { Button: 'button' }, checkedAxis: 'Selected', textEntry: { placeholder: 'Placeholder', value: 'Value' } };
const SAMPLE_SETTINGS = { ...HOUSE, ...SAID, tokenRange: PROJECTS.tokenRangeOf(JSON.parse(fs.readFileSync(path.join(SAMPLE, 'tokens.json'), 'utf8'))) };
const library = Object.fromEntries(folders.map((f) => { const c = JSON.parse(fs.readFileSync(path.join(DIR, f, 'contract.json'), 'utf8')); return [c.component, PROJECTS.recordSettings({ ...c, folder: f }, SAMPLE_SETTINGS)]; }));
const CLASS = { kind: 'class', prefix: 'ds-', part: '__' }, ELEMENT = { kind: 'element', prefix: 'ds-' }, KIRBY = ELEMENT;

// a tiny document, enough for dom.js: the generated modules run here as they run in Chrome
const tinyElement = (tag) => ({ tag, tagName: tag.toUpperCase(), attrs: {}, kids: [], up: null, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, get attributes() { return Object.entries(this.attrs).map(([name, value]) => ({ name, value })); }, hasAttribute(k) { return k in this.attrs; }, removeAttribute(k) { delete this.attrs[k]; },
    addEventListener() {}, append(...xs) { for (const x of xs) { if (typeof x === 'object') x.up = this; this.kids.push(x); } }, get children() { return this.kids.filter((x) => typeof x === 'object'); },
    insertBefore(x, r) { x.up = this; const i = r ? this.kids.indexOf(r) : -1; if (i < 0) this.kids.push(x); else this.kids.splice(i, 0, x); },
    remove() { this.up.kids.splice(this.up.kids.indexOf(this), 1); }, replaceWith(x) { x.up = this.up; this.up.kids.splice(this.up.kids.indexOf(this), 1, x); },
    get textContent() { return this.kids.map((x) => (typeof x === 'string' ? x : x.textContent)).join(''); }, set textContent(s) { this.kids = [String(s)]; } });
/* ── a part's variable modes ── */
{ // each under the attribute the token build writes it as: a part's own as it stands, one a variant sets chosen by its props
  const card = { contract: 1, component: 'Mode card', props: { breakpoint: { type: 'enum', values: ['md', 'sm'], default: 'md', figma: 'Breakpoint' } },
    anatomy: { root: { kind: 'container', modes: { '5-responsive-type': 'desktop' } }, panel: { kind: 'container', parent: 'root', order: 0, modes: { theme: 'dark' } } },
    variants: [{ when: { breakpoint: 'sm' }, set: { 'root.modes': { '5-responsive-type': 'mobile' } } }] };
  const r = toReact(card, 'mode-card', { naming: CLASS, library: {}, stylesheet: '../styles/mode-card.css' });
  ok('React: a variant\'s mode is chosen by its props, a part\'s own written as it stands',
    /data-5-responsive-type=\{\(breakpoint === "sm"\) \? "mobile" : "desktop"\}/.test(r) && /data-theme="dark"/.test(r), r);
  // a narrower combination that adds a part again with no modes gives it none there, as the add replaces it whole
  const readd = { ...card, props: { ...card.props, dense: { type: 'boolean', default: false, figma: 'Dense' } },
    variants: [{ when: { breakpoint: 'sm' }, set: { 'panel.modes': { theme: 'light' } } }, { when: { breakpoint: 'sm', dense: true }, combination: true, add: { panel: { kind: 'container', parent: 'root', order: 0 } } }] };
  const rr = toReact(readd, 'mode-card', { naming: CLASS, library: {}, stylesheet: '../styles/mode-card.css' });
  ok('a narrower combination that adds a part again with no modes gives it none there', /data-theme=\{\(breakpoint === "sm" && dense\) \? "" : \(\(breakpoint === "sm"\) \? "light" : "dark"\)\}/.test(rr), rr.split('\n').filter((l) => /data-theme/.test(l)).join('\n'));
  // (2026-11-27, a link's icon at press: a pointer state's variant that adds a part again where no other state draws it
  // carries the modes it says, none where it says none; the markup holds them under the rest of its props, as only the
  // pointer state draws the part there)
  const link = { contract: 1, component: 'Mode link', props: { state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'], figma: 'State' }, blank: { type: 'boolean', default: false, figma: 'Blank' }, tone: { type: 'enum', values: ['plain', 'inverse'], default: 'plain', figma: 'Tone' } },
    anatomy: { root: { kind: 'container' } },
    variants: [{ when: { blank: true }, add: { icon: { kind: 'container', parent: 'root', order: 0, modes: { theme: 'link' } } } }, { when: { blank: true, tone: 'inverse' }, remove: ['icon'] }, { when: { state: 'press', blank: true, tone: 'inverse' }, add: { icon: { kind: 'container', parent: 'root', order: 0 } } }] };
  const rl = toReact(link, 'mode-link', { naming: CLASS, library: {}, stylesheet: '../styles/mode-link.css' });
  ok('React: modes a pointer state\'s add draws a part with, where only it draws the part, are held under the rest of its props',
    /data-theme=\{\(tone === "inverse"\) \? "" : "link"\}/.test(rl), rl.split('\n').filter((l) => /data-theme/.test(l)));
  // (review: a state the product sets, disabled, that draws the part there too is the rest's as much as the default:
  // the pointer state's modes are then no longer the only ones there, and are not written over it)
  const dim = { ...link, props: { ...link.props, state: { ...link.props.state, values: ['rest', 'press', 'disabled'] } }, variants: [...link.variants, { when: { state: 'disabled', blank: true, tone: 'inverse' }, add: { icon: { kind: 'container', parent: 'root', order: 0, modes: { theme: 'dim' } } } }] };
  const rd = toReact(dim, 'mode-link', { naming: CLASS, library: {}, stylesheet: '../styles/mode-link.css' });
  ok('…but not where a state the product sets draws the part there too', !/data-theme=\{\(blank && tone === "inverse"\) \? ""/.test(rd), rd.split('\n').filter((l) => /data-theme/.test(l)));
  // (but where the rest draws the part there too, the markup keeps the rest's: the pointer state's are the gap)
  const kept = { ...link, variants: link.variants.filter((v) => !v.remove) };
  // (2026-11-28, a flag's close button: a part only variants draw, toned at one appearance alone, carries each one's modes)
  const flag = { contract: 1, component: 'Mode flag', props: { tone: { type: 'enum', values: ['info', 'warning'], default: 'info', figma: 'Tone' } },
    anatomy: { root: { kind: 'container' } },
    variants: [{ when: { tone: 'info' }, add: { close: { kind: 'container', parent: 'root', order: 0 } } }, { when: { tone: 'warning' }, add: { close: { kind: 'container', parent: 'root', order: 0, modes: { theme: 'inverse' } } } }] };
  // (rendered, at each tone: the modes its variant draws it with, and none where it draws none)
  const fdir = fs.mkdtempSync(path.join(os.tmpdir(), 'mode-flag-'));
  globalThis.document = { createElement: tinyElement };
  const drawFlag = async (c, tone) => { const d = fs.mkdtempSync(path.join(fdir, 'v')); fs.writeFileSync(path.join(d, 'dom.js'), DOM); fs.mkdirSync(path.join(d, 'mode-flag')); fs.writeFileSync(path.join(d, 'mode-flag', 'mode-flag.js'), toElement(c, 'mode-flag', { naming: ELEMENT, library: {} })); const root = (await import(path.join(d, 'mode-flag', 'mode-flag.js'))).renderModeFlag({ tone }); const close = (root.kids || []).find((k) => typeof k !== 'string' && k.attrs['data-part'] === 'close'); return close ? close.attrs['data-theme'] ?? null : 'none drawn'; };
  const toned = [await drawFlag(flag, 'warning'), await drawFlag(flag, 'info')];
  ok('a part only variants draw carries the modes each one draws it with, rendered at each', toned[0] === 'inverse' && !toned[1], JSON.stringify(toned));
  const alike = { ...flag, variants: flag.variants.map((v) => ({ ...v, add: { close: { ...v.add.close, modes: { theme: 'inverse' } } } })) };
  const both = [await drawFlag(alike, 'warning'), await drawFlag(alike, 'info')];
  ok('…and where they all draw it alike, carries it at each', both.every((t) => t === 'inverse'), JSON.stringify(both));
  // (2026-12-20, a form message's icon: a base part a variant adds again with modes, none set, carries them there, as
  // the add replaces the part whole)
  const based = { ...flag, anatomy: { root: { kind: 'container' }, close: { kind: 'container', parent: 'root', order: 0 } }, variants: [flag.variants[1]] };
  const rebased = [await drawFlag(based, 'warning'), await drawFlag(based, 'info')];
  ok('a base part a variant adds again with modes carries them there, and none elsewhere', rebased[0] === 'inverse' && !rebased[1], JSON.stringify(rebased));
  delete globalThis.document; fs.rmSync(fdir, { recursive: true, force: true });
  ok('…and where the rest draws the part there too, the rest\'s modes stay', /data-theme="link"/.test(toReact(kept, 'mode-link', { naming: CLASS, library: {}, stylesheet: '../styles/mode-link.css' })));
}

/* ── React, as text ── */
const button = toReact(library.Button, 'button', { naming: CLASS, library, stylesheet: '../styles/button.css', settings: SAMPLE_SETTINGS });
// covers markup: button
ok('React: its own props typed, and every other prop the button takes, its ref and its events with them', /export type ButtonProps = Own & Omit<ComponentPropsWithRef<"button">, keyof Own>;/.test(button) && /type = "button", className, onClick, \.\.\.rest \}: ButtonProps/.test(button));
// covers markup: button
// covers kb: code-a11y.aria-the-first-rule-and-when-it-is.1
ok('React: the rest reaches the native button first, so what the component sets is not lost to it; busy, a submit button submits nothing', /<button \{\.\.\.rest\} type=\{state === "loading" \? "button" : type\} disabled=\{disabled\}/.test(button));
ok('React: the caller\'s class joins the component\'s, never replaces it', /className=\{cx\("ds-button", className\)\}/.test(button));
ok('React: a value is the attribute the sheet keys on; a yes-or-no "true" or "false", as the sheet reads either default', /data-size=\{size\}/.test(button) && /data-show-icon=\{String\(showIcon\)\}/.test(button));
// covers markup: button
ok('React: Role, ARIA\'s own attribute, is roleOption as any clash is <name>Option, said, its hook still the sheet\'s data-role (code-standard rule 9)', /roleOption\?: ButtonRoleOption;/.test(button) && /data-role=\{roleOption\}/.test(button) && !/\brole\?:/.test(button) && /frontend-build: roleOption: Figma's /.test(button));
// covers markup: button
ok('React: a busy state keeps the button focusable and refuses its action, and is a gap to announce', /aria-disabled=\{state === "loading" \|\| undefined\}/.test(button) && /onClick=\{state === "loading" \? undefined : onClick\}/.test(button) && /frontend-build: state: say it in the page's status region/.test(button) && !/ disabled=\{state/.test(button));
{ // which value is busy is the settings' busyStates (the house's Loading among them), in any case: a project names its own
  const busyOf = (t) => propsOf(library.Button, library, undefined, t).find((x) => x.key === 'state').busy.join();
  ok('a busy value is the one the settings name busy, in any case; a project\'s own list replaces the house\'s',
    busyOf(HOUSE) === 'loading' && busyOf({ ...HOUSE, busyStates: ['LOADING'] }) === 'loading' && busyOf({ ...HOUSE, busyStates: ['Spinning'] }) === '' && busyOf({ ...HOUSE, busyStates: undefined }) === ''
    // (review: none named, none busy; one name alone is a list of one; a name in another script, or in a compatibility
    // form, by its NFKC letters, marks kept; a value that is no list or name refused by name; an empty word never busy)
    && busyOf({ ...HOUSE, busyStates: [] }) === '' && busyOf({ ...HOUSE, busyStates: 'Loading' }) === 'loading' && busyOf({ ...HOUSE, busyStates: ['', '—'] }) === ''
    // (third review: a state value of punctuation alone is never busy, whatever the list holds; a mark that makes
    // another word is kept, so लोड is not लाड, nor ド ト)
    && ((vals, b) => propsOf({ ...library.Button, props: { ...library.Button.props, state: { ...library.Button.props.state, values: vals } } }, {}, undefined, { ...HOUSE, busyStates: b }).find((x) => x.key === 'state').busy.join())(['rest', '—'], ['—', 'Loading']) === ''
    && ((vals, b) => propsOf({ ...library.Button, props: { ...library.Button.props, state: { ...library.Button.props.state, values: vals } } }, {}, undefined, { ...HOUSE, busyStates: b }).find((x) => x.key === 'state').busy.join())(['rest', 'लाड', 'ト'], ['लोड', 'ド']) === ''
    && ((c) => propsOf(c, {}, undefined, { ...HOUSE, busyStates: ['Загрузка'] }).find((x) => x.key === 'state').busy.join())({ ...library.Button, props: { ...library.Button.props, state: { ...library.Button.props.state, values: ['rest', 'загрузка'] } } }) === 'загрузка'
    && ((c) => propsOf(c, {}, undefined, { ...HOUSE, busyStates: ['ＬＯＡＤＩＮＧ'] }).find((x) => x.key === 'state').busy.join())(library.Button) === 'loading'
    && /variants\.busyStates is 7/.test((() => { try { busyOf({ ...HOUSE, busyStates: 7 }); return ''; } catch (e) { return e.message; } })())); }
ok('React: a pointer state is the browser\'s, so State offers only what the product sets', /export type ButtonState = "rest" \| "loading";/.test(button) && /state\?: ButtonState;/.test(button));
// (report d71d7e6d: a screen that names a set of values, AvatarTone, had only <Name>Props to import)
ok('React: each named set of values the contract states is a type of its own, exported by the component\'s name and the prop\'s name in code',
  /^export type ButtonRoleOption = "primary" \| "secondary";$/m.test(button) && Object.values(library).every((c) => { const r = toReact(c, c.folder, { naming: CLASS, library, settings: SAMPLE_SETTINGS }); return !/^  \w+\?: "/m.test(r) && (r.match(/^export type \w+ = "/gm) || []).length === propsOf(c, library, undefined, SAMPLE_SETTINGS).filter((x) => x.type === 'enum').length; }));
{ // a name the file already has is not taken twice: its own <Name>Props, a component it imports
  const e = (figma) => ({ type: 'enum', values: ['a', 'b'], default: 'a', figma });
  const c = { contract: 1, component: 'Tag', props: { props: e('Props'), icon: e('Icon'), tone: e('Tone') }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', order: 0, component: 'Tag icon' } }, variants: [] };
  const r = toReact(c, 'tag', { naming: CLASS, library: { 'Tag icon': { contract: 1, component: 'Tag icon', folder: 'tag-icon', props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', order: 0, content: 'x' } }, variants: [] } } });
  ok('…a set whose name the file already gives something else stays in its prop, and the header says so', /import \{ TagIcon \}/.test(r) && /export type TagTone = "a" \| "b";/.test(r) && !/export type TagIcon\b/.test(r) && (r.match(/export type TagProps\b/g) || []).length === 1
    && /  props\?: "a" \| "b";/.test(r) && /  icon\?: "a" \| "b";/.test(r) && /frontend-build: props: its values are not exported as a type: TagProps is already a name in this file/.test(r) && /frontend-build: icon: [^\n]*TagIcon is already/.test(r), r); }
{ // (2026-12-20, a remove button's pressed: a pointer state the settings give no pseudo-class is the sheet's attribute,
  // to-code condition's [state="pressed"], so the markup offers it as the prop's value, or no markup reaches that rule)
  const c = { contract: 1, component: 'Remove', props: { state: { type: 'enum', values: ['default', 'hover', 'pressed'], default: 'default', role: 'interaction', pointer: ['hover', 'pressed'], figma: 'state' } }, anatomy: { root: { kind: 'container' } } };
  const st = (t) => (propsOf(c, {}, undefined, t).find((x) => x.key === 'state') || { values: [] }).values.join();
  ok('a pointer state with no pseudo-class in the settings is the prop\'s own value, as the sheet keys it; one with a pseudo-class is the browser\'s',
    st(HOUSE) === 'default,pressed' && st({ ...HOUSE, pseudoClasses: { ...HOUSE.pseudoClasses, Pressed: ':active' } }) === '', st(HOUSE)); }
ok('React: a part a later layer takes away is drawn where its own layer adds it and the other does not', /\{showIcon && !\(state === "loading"\) && \(/.test(button) && /\{state === "loading" && \(/.test(button));
ok('React: a placed component is imported and given its values by its own names', /import \{ IconContainer \} from '\.\.\/icon-container\/icon-container';/.test(button) && /<IconContainer className="ds-button__spinner" icon="loader-circle" size="16" \/>/.test(button));
// (S2 F10: a ring is the sheet's outline only where nothing code paints otherwise than the design may reach its band,
// to-code ringCovered: the sample's ring, 4 out at a width its token holds to 1, is clear of the content: the outline; of
// a width no range numbers, it may reach the content, which code may paint otherwise (a placed component under the box
// may restack it): a layer of its own)
{ const { ringCovered } = await import('./to-code.mjs');
  const unranged = PROJECTS.recordSettings(JSON.parse(JSON.stringify(library.Button)), HOUSE);
  const drawn = (c, settings) => /focus/i.test(toReact(c, 'button', { naming: CLASS, library, stylesheet: '../styles/button.css', settings }).split('export function')[1]);
  ok('React: a focus ring drawn as the sheet\'s outline is not markup; one ringCovered takes for a layer of its own is',
    !ringCovered(library.Button, SAMPLE_SETTINGS).size && !drawn(library.Button, SAMPLE_SETTINGS) && ringCovered(unranged, HOUSE).has('focusRing') && drawn(unranged, HOUSE)); }
ok('React: each prop says its default, for the editor and the docs table', /\/\*\* @default "md" \*\/\n  size\?/.test(button));
const navItem = toReact(library['Nav item'], 'nav-item', { naming: CLASS, library });
ok('React: a swap of a part inside a placed component is passed to that component\'s own prop', /<IconContainer className="ds-nav-item__icon" size="20" icon=\{icon\} \/>/.test(navItem) && /icon = "home"/.test(navItem));
ok('React: a component that holds no box is a span, so it may sit in a button; one that does is a div', /<span \{\.\.\.rest\} className=\{cx\("ds-nav-item"/.test(navItem) && /<div \{\.\.\.rest\} className=\{cx\("ds-contact-card"/.test(toReact(library['Contact card'], 'contact-card', { naming: CLASS, library })));
const panel = toReact(library['Nav panel'], 'nav-panel', { naming: CLASS, library });
ok('React: a list\'s numbered rows take the first row\'s class; a placed yes-or-no is a JSX boolean', (panel.match(/className="ds-nav-panel__item"/g) || []).length === 6 && /label="Home" icon="home" selected \/>/.test(panel) && /selected=\{false\} \/>/.test(panel) && !/=false\b/.test(panel));
ok('a component that is neither a button nor a field has its element and role as a gap', /frontend-build: its element and role: a div until frontend-build says/.test(panel));
ok('a field drawn with a Placeholder and no Value is a gap for its input', /frontend-build: a field drawn with a Placeholder and no Value text/.test(toReact(library['Search input'], 'search-input', { naming: CLASS, library })));
// a condition is asked once: a test the ones around or beside it settle is left out, and one at a state the prop does
// not offer is no branch (a comparison that can only answer one way is an error under tsc strict)
{ const lamp = { component: 'Lamp', props: { kind: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Kind' }, size: { type: 'enum', values: ['s', 'm'], default: 's', figma: 'Size' } },
    anatomy: { root: { kind: 'container' } }, variants: [{ when: { kind: 'b' }, add: { box: { kind: 'container', parent: 'root' }, 'box/in': { kind: 'text', parent: 'box', content: 'One' } } },
      { when: { kind: 'a', size: 'm' }, remove: ['box', 'box/in'] }, { when: { kind: 'a' }, set: { 'box/in.content': 'Never' } }, { when: { kind: 'b', size: 'm' }, set: { 'box/in.content': 'Two' } }] };
  const l = toReact(lamp, 'lamp', { naming: CLASS, library: {} });
  ok('a part\'s condition asks nothing its own other terms settle, and what is under it nothing it says', l.includes('{kind === "b" && (') && l.includes('{(size === "m") ? "Two" : "One"}') && !l.includes('kind === "a"') && !l.includes('Never'), l); }
const twice = { component: 'Meter', props: { status: { type: 'enum', values: ['idle', 'busy', 'done'], default: 'idle', figma: 'Status' } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { status: 'busy' }, add: { bar: { kind: 'graphic', parent: 'root' } } }, { when: { status: 'done' }, add: { bar: { kind: 'graphic', parent: 'root' } } }] };
ok('a part two values draw is drawn at either, the either-or bracketed before the && that draws it', /\{\(status === "busy" \|\| status === "done"\) && \(/.test(toReact(twice, 'meter', { naming: CLASS, library: {} })) && /\(status === "busy" \|\| status === "done"\) && h\(/.test(toElement(twice, 'meter', { naming: ELEMENT, library: {} })));
const lead = { component: 'Chip', props: { lead: { type: 'boolean', default: false, figma: 'Lead' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', order: 0, content: 'Chip' } }, variants: [{ when: { lead: true }, add: { mark: { kind: 'graphic', parent: 'root', order: 0 } }, set: { 'label.order': 1 } }] };
// a part turned a quarter in some combination is drawn inside a wrapper (to-code turnedParts: the box its turn is laid out
// by), in every combination, so one markup serves both; any other turn is drawn as it stands
{ const upright = { contract: 1, component: 'Upright', props: { orientation: { type: 'enum', values: ['horizontal', 'vertical'], default: 'horizontal', figma: 'Orientation' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, track: { kind: 'container', parent: 'root', order: 0, width: 'fill', height: 16 }, end: { kind: 'text', parent: 'root', order: 1, content: 'x' } },
    variants: [{ when: { orientation: 'vertical' }, set: { 'root.layout': { direction: 'column' }, 'track.rotation': -90 } }] };
  const el = toElement(upright, 'upright', { naming: ELEMENT, library: {} }), react = toReact(upright, 'upright', { naming: CLASS, library: {} });
  ok('a part turned a quarter is drawn inside its wrapper, in markup of every kind; a part not turned is not wrapped',
    /"data-turn": "track"/.test(el) && /data-turn="track"/.test(react) && (el.match(/data-turn/g) || []).length === 1
    && el.indexOf('"data-turn": "track"') < el.indexOf('"data-part": "track"')
    && !/data-turn/.test(toElement({ ...upright, variants: [{ when: { orientation: 'vertical' }, set: { 'track.rotation': 30 } }] }, 'upright', { naming: ELEMENT, library: {} }))); }
// what scrolls beside a part fixed in its frame is drawn in one box (to-code scrollBoxes), the fixed part outside it
{ const kid = (order, o = {}) => ({ kind: 'text', parent: 'root', order, content: 'x', ...o });
  const pane = (o, variants = [], fixed = 'fixed') => ({ contract: 1, component: 'Pane', props: { long: { type: 'boolean', default: false, figma: 'Long' } }, variants, anatomy: { root: { kind: 'container', height: 90, layout: { direction: 'column' }, ...o }, a: kid(0), bar: kid(1, { position: fixed, absolute: { x: 0, y: 0 } }), b: kid(2) } });
  const react = (c) => toReact(c, 'pane', { naming: CLASS, library: {} }), DOWN = { overflowDirection: 'VERTICAL' };
  for (const [name, c] of [['always', pane(DOWN)], ['in one variant', pane({}, [{ when: { long: true }, set: { 'root.overflowDirection': 'VERTICAL' } }])]]) { const s = react(c);
    ok(`a frame that scrolls ${name} holds what scrolls in one box, its fixed part after it, outside`, /<span data-scroll>\s*<span[^>]*__a">[^\n]*\n\s*<span[^>]*__b">[^\n]*\n\s*<\/span>\s*<span[^>]*__bar">/.test(s) && s.split('data-scroll').length === 2 && /"data-scroll"/.test(toElement(c, 'pane', { naming: ELEMENT, library: {} })), s); }
  ok('a frame that never scrolls, or holds no fixed part, gets no scroll box', !/data-scroll/.test(react(pane({}))) && !/data-scroll/.test(react(pane(DOWN, [], 'absolute')))); }
ok('a part a variant adds before the rest is drawn there, not after them', /"data-part": "mark"[^]*"data-part": "label"/.test(toElement(lead, 'chip', { naming: ELEMENT, library: {} })));
const pill = { component: 'Pill', props: { size: { type: 'enum', values: ['lg', 'xs'], figmaValues: ['lg', 'xs'], default: 'lg', figma: 'Size' }, icon20: { type: 'instance', figma: 'Icon (20)', swaps: ['icon'] }, icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['icon'] } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/plus', swappedBy: 'icon20' } }, variants: [{ when: { size: 'xs' }, set: { 'icon.swappedBy': 'icon16' } }], folder: 'pill' };
const holder = { component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, pill: { kind: 'instance', parent: 'root', component: 'Pill', with: { 'Icon (20)': 'plus', 'Icon (16)': 'x', Size: 'xs' } } }, variants: [], folder: 'row' };
// the web component's module says which design component it draws, by the design's own name, so a reading names it from
// the code (from-code's component) and never from the design it is compared with
ok('a web component\'s module exports the design component it draws, by its exact name', /^export const figma = \{"component":"Pill","props":\{"icon":\[\{"instance":"Icon \(20\)","swaps":\["icon"\],"key":"icon20"\},\{"instance":"Icon \(16\)","swaps":\["icon"\],"key":"icon16"\}\]\}\};$/m.test(toElement(pill, 'pill', { naming: ELEMENT, library: { Pill: pill } })));
ok('the module says the design component\'s key too, where the contract holds one', /^export const figma = \{"component":"Pill","key":"k1","props":\{"icon":\[\{"instance":"Icon \(20\)","swaps":\["icon"\],"key":"icon20"\},\{"instance":"Icon \(16\)","swaps":\["icon"\],"key":"icon16"\}\]\}\};$/m.test(toElement({ ...pill, figma: { key: 'k1' } }, 'pill', { naming: ELEMENT, library: { Pill: pill } })));
// and the design prop each argument answers to, by the design's own name (from-code's propNames): a text and a yes-or-no,
// never an enum or a swap
{ const loz = { component: 'Lozenge', props: { label: { type: 'string', default: 'Label', figma: '✏️ label', sets: ['label'] }, isBold: { type: 'boolean', default: false, figma: 'isBold' }, ...pill.props }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Label' }, icon: pill.anatomy.icon }, variants: pill.variants, folder: 'lozenge' };
  ok('the module says each text\'s and yes-or-no\'s design prop by its argument, never an enum\'s; a merged swap by the swaps it stands for',
    /^export const figma = \{"component":"Lozenge","props":\{"label":"✏️ label","isBold":"isBold","icon":\[\{"instance":"Icon \(20\)","swaps":\["icon"\],"key":"icon20"\},\{"instance":"Icon \(16\)","swaps":\["icon"\],"key":"icon16"\}\]\}\};$/m.test(toElement(loz, 'lozenge', { naming: ELEMENT, library: { Lozenge: loz } })));
  // a number and a slot too, and an argument renamed off an HTML attribute's name (title as titleOption) by the name it takes
  const full = { ...loz, props: { ...loz.props, count: { type: 'number', default: 3, figma: '# count' }, items: { type: 'slot', figma: 'Items slot' }, title: { type: 'string', default: 'T', figma: '✏️ title', sets: ['head'] } },
    anatomy: { ...loz.anatomy, list: { kind: 'slot', parent: 'root', content: '{items}' }, head: { kind: 'text', parent: 'root', content: 'T' } } };
  const said = codeFigma(toElement(full, 'lozenge', { naming: ELEMENT, library: { Lozenge: full } }));
  ok('the module says a number\'s and a slot\'s design prop, and a renamed argument\'s by the name it takes',
    said && said.props.count === '# count' && said.props.items === 'Items slot' && said.props.titleOption === '✏️ title' && !('title' in said.props), JSON.stringify(said));
  // and the contract key each renamed argument stands for (from-code's declaredKeys), never an argument not renamed
  ok('the module says the contract key of each argument it renamed off an HTML attribute\'s name',
    JSON.stringify(said.renamed) === '{"titleOption":"title"}' && !('renamed' in (codeFigma(toElement(loz, 'lozenge', { naming: ELEMENT, library: { Lozenge: loz } })) || {})), JSON.stringify(said)); }
// a swap, as Code Connect's figma.instance says it: the design's instance prop and the layers it swaps (an icon merged from
// a swap per size answers to each, by contract key); and each design component it draws by name, a mark, by its key
// (from-code's propSwaps and labelGlyphs)
{ const badge = { component: 'Badge', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] }, alert: { type: 'boolean', default: false, figma: 'Alert', axis: true } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/plus', key: 'kp' } }, variants: [{ when: { alert: true }, set: { 'icon.component': 'Icon/warn', 'icon.key': 'kw' } }], folder: 'badge' };
  const said = codeFigma(toElement(badge, 'badge', { naming: ELEMENT, library: { Badge: badge } }));
  ok('the module says a swap\'s design prop and the layers it swaps, and each glyph it draws by name with its key',
    said && JSON.stringify(said.props.icon) === JSON.stringify({ instance: 'Icon', swaps: ['icon'] }) && JSON.stringify(said.glyphs) === JSON.stringify({ 'Icon/plus': 'kp', 'Icon/warn': 'kw' }), JSON.stringify(said));
  const keyed = { ...pill, anatomy: { ...pill.anatomy, icon: { ...pill.anatomy.icon, key: 'kp' } } }, merged = codeFigma(toElement(keyed, 'pill', { naming: ELEMENT, library: { Pill: keyed } }));
  ok('an icon merged from a swap per size says each swap it stands for, by its contract key; its glyph is still said',
    merged && JSON.stringify(merged.props.icon) === JSON.stringify([{ instance: 'Icon (20)', swaps: ['icon'], key: 'icon20' }, { instance: 'Icon (16)', swaps: ['icon'], key: 'icon16' }]) && merged.glyphs['Icon/plus'] === 'kp', JSON.stringify(merged));
  // (the merged icon's props stay plain data: a reading keys its cache by them, and a list holding the prop itself was a
  // cycle no JSON writes, material3's run of 2026-12-10)
  ok('a merged icon\'s props are written as JSON', (() => { try { return JSON.stringify(propsOf(keyed, { Pill: keyed })).includes('"icon20"'); } catch { return false; } })());
  // a slot, by its design name with the settings and preferred instances Figma gives it (from-code's labelSlots); one
  // with neither, by its name alone
  const tray = { component: 'Tray', props: { contentSlot: { type: 'slot', figma: 'Content slot', settings: { minChildren: null, allowPreferredValuesOnly: false }, preferred: ['k9'], preferredTypes: { k9: 'COMPONENT_SET' } }, extra: { type: 'slot', figma: 'Extra' } },
    anatomy: { root: { kind: 'container' }, content: { kind: 'slot', parent: 'root', content: '{contentSlot}' }, more: { kind: 'slot', parent: 'root', content: '{extra}' } }, variants: [], folder: 'tray' };
  const slots = codeFigma(toElement(tray, 'tray', { naming: ELEMENT, library: { Tray: tray } }));
  ok('the module says a slot by its design name with its settings, preferred instances and their kinds; one with none, by its name',
    slots && JSON.stringify(slots.props.contentSlot) === JSON.stringify({ slot: 'Content slot', settings: { minChildren: null, allowPreferredValuesOnly: false }, preferred: ['k9'], preferredTypes: { k9: 'COMPONENT_SET' } }) && slots.props.extra === 'Extra', JSON.stringify(slots));
  const lib = { Pill: { ...pill, figma: { key: 'k1' } } };
  { // (2026-12-10, S2 F8) the layer each box draws as its focus ring, which code draws as the box's outline, named in the label
    const ring = { kind: 'graphic', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus/focus', width: 2 } };
    const c = (adds) => ({ component: 'Field', props: { state: { type: 'enum', values: ['enabled', 'focus'], default: 'enabled', role: 'interaction' }, size: { type: 'enum', values: ['s', 'l'], default: 's' } },
      anatomy: { root: { kind: 'container' }, input: { kind: 'container', parent: 'root', order: 0 } }, variants: adds });
    const one = c([{ when: { state: 'focus' }, add: { focusBorder: { ...ring, parent: 'root', name: 'Focus border', order: 1 }, 'input/focusBorder': { ...ring, parent: 'input', order: 0 } } }, { when: { state: 'focus', size: 'l' }, add: { focusBorder: { ...ring, parent: 'root', name: 'Focus border', order: 1 } } }]);
    const two = c([{ when: { state: 'focus', size: 's' }, add: { focusBorder: { ...ring, parent: 'root' } } }, { when: { state: 'focus', size: 'l' }, add: { outerRing: { ...ring, parent: 'root' } } }]);
    const rest = c([{ when: { size: 'l' }, add: { focusBorder: { ...ring, parent: 'root' } } }]);
    const half = (named) => c([{ when: { state: 'focus', size: 's' }, add: { focusBorder: { ...ring, parent: 'root', ...(named && { name: 'Focus border' }) } } }, { when: { state: 'focus', size: 'l' }, add: { focusBorder: { ...ring, parent: 'root', ...(!named && { name: 'Focus border' }) } } }]);
    const named2 = c([{ when: { state: 'focus', size: 's' }, add: { focusBorder: { ...ring, parent: 'root', name: 'A' } } }, { when: { state: 'focus', size: 'l' }, add: { focusBorder: { ...ring, parent: 'root', name: 'B' } } }]);
    ok('ringKeys: each box\'s one focus ring layer by key and name; a box two layers ring, or a layer no focus variant adds, says none; the label carries them',
      JSON.stringify(ringKeys(one)) === JSON.stringify({ input: { key: 'input/focusBorder' }, root: { key: 'focusBorder', name: 'Focus border' } })
      && JSON.stringify(ringKeys(two)) === '{}' && JSON.stringify(ringKeys(rest)) === '{}' && [true, false].every((n) => JSON.stringify(ringKeys(half(n))) === JSON.stringify({ root: { key: 'focusBorder', name: 'Focus border' } })) && JSON.stringify(ringKeys(named2)) === '{}'
      && /"rings":\{"input":\{"key":"input\/focusBorder"\},"root":\{"key":"focusBorder","name":"Focus border"\}\}/.test(toElement({ ...one, folder: 'field' }, 'field', { library: {} }))); }
  ok('glyphKeys: a component the library holds is no mark; a name under two keys says neither; a name with no key, none',
    JSON.stringify(glyphKeys({ anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Pill', key: 'k1' }, b: { kind: 'instance', parent: 'root', component: 'Icon/x', key: '1' }, c: { kind: 'instance', parent: 'root', component: 'Icon/x', key: '2' }, d: { kind: 'instance', parent: 'root', component: 'Icon/y' } }, variants: [] }, lib)) === '{}');
  // (review of 2026-11-30: a keyless placement beside a keyed one of the same name is two components, so neither is said)
  ok('glyphKeys: a name placed keyed in one place and keyless in another says neither, in either order',
    JSON.stringify(glyphKeys({ anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/z', key: 'kz' } }, variants: [{ when: { x: true }, add: { b: { kind: 'instance', parent: 'root', component: 'Icon/z' } } }] }, lib)) === '{}'
    && JSON.stringify(glyphKeys({ anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Icon/z' }, a: { kind: 'instance', parent: 'root', component: 'Icon/z', key: 'kz' } }, variants: [] }, lib)) === '{}'); }
ok('a placed component with a swap per size is given the one its size draws (xs: Icon (16))', /placed\(parts\["[^"]*"\], renderPill, \{ icon: "x"/.test(toElement(holder, 'row', { naming: ELEMENT, library: { Pill: pill, Row: holder } })));
// two swaps each on its own layer (an Icon and an Icon (selected), the shown layer handed to the second when selected):
// each stays its own prop, its default the component on the layer it drives, each layer drawing the one that drives it
const toggled = { component: 'Toggle', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['a', 'b'] }, iconSelected: { type: 'instance', figma: 'Icon (selected)', swaps: ['a', 'b'] }, selected: { type: 'boolean', default: false, figma: 'Selected', axis: true } },
  anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icons/filled', swappedBy: 'iconSelected', opacity: 0, order: 0 }, b: { kind: 'instance', parent: 'root', component: 'Icons/outline', swappedBy: 'icon', order: 1 } },
  variants: [{ when: { selected: true }, set: { 'a.component': 'Icons/outline', 'a.swappedBy': 'icon', 'b.component': 'Icons/filled', 'b.swappedBy': 'iconSelected' } }], folder: 'toggle' };
// a swap per size whose layers both sit in the base anatomy, each removed at the other size: never drawn together, so
// still one icon
const icons = (c) => JSON.stringify(propsOf(c).filter((x) => x.type === 'icon').map((x) => [x.name, x.figmas || null]));
const sized = { component: 'Sized', props: { size: { type: 'enum', values: ['md', 'sm'], figmaValues: ['md', 'sm'], default: 'md', figma: 'Size' }, icon20: { type: 'instance', figma: 'Icon (20)', swaps: ['i20', 'i16'] }, icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['i20', 'i16'] } },
  anatomy: { root: { kind: 'container' }, i20: { kind: 'instance', parent: 'root', component: 'Icon/plus', swappedBy: 'icon20', order: 0 }, i16: { kind: 'instance', parent: 'root', component: 'Icon/plus', swappedBy: 'icon16', order: 1 } },
  variants: [{ when: { size: 'md' }, remove: ['i16'] }, { when: { size: 'sm' }, remove: ['i20'] }], folder: 'sized' };
ok('a swap per size, its layers both in the base and each removed at the other size, is still one icon', icons(sized) === '[["icon",["Icon (20)","Icon (16)"]]]', icons(sized));
// two swaps of one layer, the selected variant handing it to the second with a glyph of its own (an Icon and an Icon
// (selected), a filled glyph when selected): two props, the layer drawing the second's where it drives it
{ const one = { component: 'One', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] }, iconSelected: { type: 'instance', figma: 'Icon (selected)', swaps: ['icon'] }, selected: { type: 'boolean', default: false, figma: 'Selected', axis: true } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/outline', key: 'k-outline', swappedBy: 'icon' } },
    variants: [{ when: { selected: true }, set: { 'icon.component': 'Icons/filled', 'icon.key': 'k-filled', 'icon.swappedBy': 'iconSelected' } }], folder: 'one' };
  ok('two swaps of one layer whose glyphs differ where each drives it stay two icons', icons(one) === '[["icon",null],["iconSelected",null]]', icons(one)); }
// (report 7592d09a: two swaps of one layer, one of them driving no layer anywhere: no source states the glyph it gives,
// so nothing proves the two one prop, and merging them dropped a Figma prop with no word)
{ const idle = (by) => ({ component: 'Idle', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] }, iconSelected: { type: 'instance', figma: 'Icon (selected)', swaps: ['icon'] } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/outline', key: 'k-outline', ...(by && { swappedBy: by }) } }, variants: [], folder: 'idle' });
  const says = (by) => unsaidIn(idle(by), { library: {} }).filter((u) => u.kind === 'ambiguous').map((u) => u.at).join();
  ok('two swaps of one layer, one driving no layer, are not proved one: each stays its own prop, said ambiguous',
    [null, 'icon'].every((by) => icons(idle(by)) === '[["icon",null],["iconSelected",null]]') && says(null) === 'icon' && says('icon') === 'props.iconSelected', JSON.stringify([icons(idle()), says(null), icons(idle('icon')), says('icon')])); }
// a base layer on one swap and a layer a variant adds on another, drawn together there: two props
const added = { component: 'Added', props: { on: { type: 'boolean', default: false, figma: 'On', axis: true }, icon: { type: 'instance', figma: 'Icon', swaps: ['a', 'b'] }, icon2: { type: 'instance', figma: 'Icon 2', swaps: ['a', 'b'] } },
  anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/plus', swappedBy: 'icon', order: 0 } },
  variants: [{ when: { on: true }, add: { b: { kind: 'instance', parent: 'root', component: 'Icon/minus', swappedBy: 'icon2', order: 1 } } }], folder: 'added' };
ok('a base layer on one swap and a variant\'s added layer on another, drawn together, stay two props', icons(added) === '[["icon",null],["icon2",null]]', icons(added));
// (report 7f39e620: what the contract does not state in the one shape every translator counts its gaps in, to-code's
// sheetAndGaps too, and its count in each file's banner; none, no line)
{ const { unstatedIn = () => null } = await import('./to-markup.mjs'); // (code without it fails the case by its name)
  const lib = {}, some = { component: 'Some', folder: 'some', props: { label: { type: 'string', figma: 'Label', sets: ['x', 'y'] }, open: { type: 'boolean', figma: 'Open' } }, anatomy: { root: { kind: 'container' }, x: { kind: 'text', parent: 'root', content: 'One' }, y: { kind: 'text', parent: 'root', content: 'Two' } }, variants: [] };
  const none = { component: 'None', folder: 'none', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const heads = (c) => [toElement(c, c.folder, { naming: ELEMENT, library: lib }), toReact(c, c.folder, { naming: CLASS, library: lib }), toSnippet(c, c.folder, { naming: KIRBY, library: lib })].map((s) => (s.match(/ \* Not stated by the contract: (\d+)/) || [])[1] || null);
  const got = unstatedIn(some, { library: lib }), nil = unstatedIn(none, { library: lib });
  ok('what the contract does not state is returned in the one shape, `unstated`, its count in the banner of each file; none, no line',
    got?.gaps.length === 2 && got.gaps.every((g) => g.at && g.kind && g.why) && JSON.stringify(got.assisted) === '{}' && JSON.stringify(got.gaps) === JSON.stringify(unsaidIn(some, { library: lib }))
    && heads(some).join() === '2,2,2' && JSON.stringify(nil) === '{"gaps":[],"assisted":{}}' && heads(none).every((x) => x === null), JSON.stringify([got, heads(some), nil, heads(none)])); }
// (…and a token the build writes per collection, bound by a layer added inside a placed component whose spec records no
// collection: one of kind token-collection, counted in the file's banner; eval's own list, unsaidIn, is without it)
{ const { unstatedIn } = await import('./to-markup.mjs');
  const card = { component: 'Card', folder: 'card', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const hold = { component: 'Hold', folder: 'hold', props: {}, anatomy: { root: { kind: 'container' }, card: { kind: 'instance', parent: 'root', component: 'Card' }, 'card/box': { kind: 'container', parent: 'card', width: 8, height: 8, background: 'pill-fill' } }, variants: [] };
  const o = { library: { Card: card, Hold: hold }, settings: { ...HOUSE, prefixedTokens: ['pill-fill'] } }, got = unstatedIn(hold, o).gaps, el = toElement(hold, 'hold', { naming: ELEMENT, ...o });
  ok('a token the markup cannot name is among them, by its kind, and in the banner\'s count',
    got.some((g) => g.at === 'pill-fill' && g.kind === 'token-collection' && /take the snapshot again/.test(g.why)) && !unsaidIn(hold, o).some((g) => g.kind === 'token-collection') && el.includes(` * Not stated by the contract: ${got.length}\n`) && /frontend-build: Hold binds pill-fill/.test(el), JSON.stringify(got) + el); }
// (report afe69a39: a component the library does not hold, inside a held placed one, by each way it gets there: a layer
// added, one in place of another library's, one in place of a held one. Its mark says the props it is given, as the same
// instance placed at the top level does, and none of the mark's it takes the place of; React, which sets nothing inside a placed one, says each is not drawn)
{ const far = (parent, w) => ({ kind: 'instance', parent, component: 'Far badge', key: 'k-far', ...(w && { with: w }) }), root = { root: { kind: 'container' } };
  const dot = { component: 'Dot', folder: 'dot', props: {}, anatomy: { ...root, t: { kind: 'text', parent: 'root', content: 'x' } }, variants: [] };
  const card = { component: 'Card', folder: 'card', props: {}, anatomy: { ...root, body: { kind: 'container', parent: 'root', order: 0 }, pic: { kind: 'instance', parent: 'root', component: 'Glyph', with: { Tone: 'Loud' }, order: 1 }, dot: { kind: 'instance', parent: 'root', component: 'Dot', order: 2 } }, variants: [] };
  const hold = (w) => ({ component: 'Hold', folder: 'hold', props: {}, anatomy: { ...root, card: { kind: 'instance', parent: 'root', component: 'Card' }, 'card/body': { kind: 'container', parent: 'card' }, 'card/body/badge': far('card/body', w), 'card/pic': far('card', w), 'card/dot': far('card', w), top: far('root', w) }, variants: [] });
  const drawn = (w) => { const h = hold(w), o = { library: { Dot: dot, Card: card, Hold: h } }; return [toElement(h, 'hold', { naming: ELEMENT, ...o }), toReact(h, 'hold', { naming: CLASS, ...o })]; };
  const said = JSON.stringify(JSON.stringify({ Count: '3' })), [el, re] = drawn({ Count: '3' }), [bare] = drawn(null), times = (s, x) => s.split(x).length - 1;
  ok('a component the library does not hold says the props it is given at every depth: added, swapped for a mark, swapped for a held one',
    times(el, '"data-icon": "Far badge"') === 4 && times(el, `"data-with": ${said}`) === 4 && !/Count|Loud/.test(bare) && /"data-icon": "Far badge", "data-with": null/.test(bare) && times(re, 'Count') === 1 && ['Badge', 'Pic', 'Dot'].every((x) => re.includes(`${x}: drawn here inside Card, which has no prop for it`)), el + re + bare); }
// (NG-b's `ambiguous`, no-guess row 81: a layer two unmerged swaps both list, which says by neither which drives it, is
// drawn as its own glyph, never given the first swap, said and counted)
{ const three = { component: 'Three', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['a', 'b', 'c'] }, icon2: { type: 'instance', figma: 'Icon 2', swaps: ['a', 'b', 'c'] } },
    anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/plus', swappedBy: 'icon', order: 0 }, b: { kind: 'instance', parent: 'root', component: 'Icon/minus', swappedBy: 'icon2', order: 1 }, c: { kind: 'instance', parent: 'root', component: 'Icon/dot', order: 2 } }, variants: [], folder: 'three' };
  const el = toElement(three, 'three', { naming: ELEMENT, library: {} });
  ok('a layer two swaps drive, neither said by the layer, takes neither: its own glyph drawn, refused ambiguous',
    /"data-part": "c", "data-icon": "Icon\/dot"/.test(el) && unsaidIn(three, { library: {} }).some((u) => u.kind === 'ambiguous' && u.at === 'c'), el); }
// (and a mark the library does not hold inside a placed one, given two props that each name another glyph: none drawn)
{ const wrap = { contract: 1, component: 'Wrap', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Glyph', with: { P: 'A', Q: 'A' } }, 'mark/a': { kind: 'instance', parent: 'mark', component: 'A' } }, variants: [] };
  const hold = (w) => ({ contract: 1, component: 'Hold', props: {}, anatomy: { root: { kind: 'container' }, w: { kind: 'instance', parent: 'root', component: 'Wrap' }, 'w/mark': { kind: 'instance', parent: 'w', component: 'Glyph', with: w } }, variants: [] });
  const two = hold({ P: 'B', Q: 'C' }), one = hold({ P: 'B', Q: 'A' }), L2 = (h) => ({ Wrap: wrap, Hold: h });
  ok('a placed mark given two props that each name another glyph draws neither: refused ambiguous; given one, that one',
    unsaidIn(two, { library: L2(two) }).some((u) => u.kind === 'ambiguous' && u.at === 'w/mark') && !/"data-icon": "[BC]"/.test(toElement(two, 'hold', { naming: ELEMENT, library: L2(two) }))
    && !unsaidIn(one, { library: L2(one) }).some((u) => u.kind === 'ambiguous') && unsaidIn(one, { library: L2(one) }).filter((u) => u.at === 'w/mark' && u.kind === 'not-recorded').length === 1 && /"data-icon": "B"/.test(toElement(one, 'hold', { naming: ELEMENT, library: L2(one) }))); }
const toggledEl = toElement(toggled, 'toggle', { naming: ELEMENT });
ok('two swaps each driving its own layer stay two props, each defaulting to its own layer\'s component', JSON.stringify(propsOf(toggled).filter((x) => x.type === 'icon').map((x) => [x.name, x.default])) === '[["icon","Icons/outline"],["iconSelected","Icons/filled"]]', JSON.stringify(propsOf(toggled)));
ok('each layer draws the swap that drives it, handed over where a variant says', /"data-part": "b", "data-icon": selected \? iconSelected : icon/.test(toggledEl) && /"data-part": "a", "data-icon": selected \? icon : iconSelected/.test(toggledEl), toggledEl);
// two swaps over two glyph layers (a navigation item's: Icon and Icon (selected), each linked to icon and icon_2), the
// instance stating only the second layer's glyph: it is given the swap whose value that glyph is
// (one prop in code: the second layer is each swap's at its own size, the same glyph at both; the first says no driver)
{ const item = { component: 'Item', props: { size: { type: 'enum', values: ['md', 'sm'], figmaValues: ['md', 'sm'], default: 'md', figma: 'Size' }, icon: { type: 'instance', figma: 'Icon', swaps: ['icon', 'icon_2'] }, iconSelected: { type: 'instance', figma: 'Icon (selected)', swaps: ['icon', 'icon_2'] } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/stars_filled', order: 0 }, icon_2: { kind: 'instance', parent: 'root', component: 'Icons/stars', swappedBy: 'icon', order: 1 } }, variants: [{ when: { size: 'sm' }, set: { 'icon_2.swappedBy': 'iconSelected' } }], folder: 'item' };
  // (by the key the instance records for each swap, derive's withKeys, held to the key of the one drawn there; never its name)
  const rail = { component: 'Rail', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', with: { Icon: 'stars', 'Icon (selected)': 'stars_filled' }, withKeys: { Icon: 'k-stars', 'Icon (selected)': 'k-filled' } }, 'item/icon_2': { kind: 'instance', parent: 'item', component: 'Icons/stars_filled', key: 'k-filled', order: 1 } }, variants: [], folder: 'rail' };
  ok('of two swaps over the same glyph layers, the one whose key the instance draws on any of them', /placed\(parts\["[^"]*"\], renderItem, \{ icon\w*: "stars_filled"/.test(toElement(rail, 'rail', { naming: ELEMENT, library: { Item: item, Rail: rail } })));
  // (NG-b's `ambiguous`, no-guess row 81: no glyph drawn in the instance and nothing saying which swap drives it: none
  // passed, never the first, said and counted)
  const bare = { ...rail, anatomy: { root: rail.anatomy.root, item: rail.anatomy.item } }, bareLib = { Item: item, Rail: bare }, bareEl = toElement(bare, 'rail', { naming: ELEMENT, library: bareLib });
  ok('a swap per size given two values, the instance drawing neither and no layer saying which drives it, passes none: refused ambiguous',
    !/icon\w*: "stars/.test(bareEl) && unsaidIn(bare, { library: bareLib }).some((u) => u.kind === 'ambiguous' && u.at === 'item' && /given stars and stars_filled/.test(u.why)), bareEl);
  // (both given the one component, by its key: one value, whichever drives the layer, passed and nothing refused; a
  // button's Icon (16) and Icon (20) both set to one glyph, its icon hidden; the same name under two keys is still two)
  const oneOf = (keys) => { const r = { ...bare, anatomy: { root: bare.anatomy.root, item: { ...bare.anatomy.item, with: { Icon: 'stars', 'Icon (selected)': 'stars' }, withKeys: keys } } }; return [toElement(r, 'rail', { naming: ELEMENT, library: { Item: item, Rail: r } }), unsaidIn(r, { library: { Item: item, Rail: r } })]; };
  const [oneEl, oneSaid] = oneOf({ Icon: 'k-stars', 'Icon (selected)': 'k-stars' }), [twoEl, twoSaid] = oneOf({ Icon: 'k-stars', 'Icon (selected)': 'k-other' });
  ok('a swap per size given one component by its key under each, the instance drawing neither, passes it: nothing ambiguous; one name under two keys stays refused',
    /icon\w*: "stars"/.test(oneEl) && !oneSaid.some((u) => u.kind === 'ambiguous') && !/icon\w*: "stars/.test(twoEl) && twoSaid.some((u) => u.kind === 'ambiguous' && u.at === 'item'), JSON.stringify([oneEl, oneSaid, twoEl, twoSaid]));
  // (a walk before snapshot 0.135.0 records no keys: neither is matched by its name, none passed, said and counted)
  const old = { ...rail, anatomy: { ...rail.anatomy, item: { ...rail.anatomy.item, withKeys: undefined } } }, oldEl = toElement(old, 'rail', { naming: ELEMENT, library: { Item: item, Rail: old } });
  const oldSaid = unsaidIn(old, { library: { Item: item, Rail: old } });
  ok('a swap per size recorded by name alone is matched by no name: none passed, refused as unkeyed (retake at 0.135.0)',
    !/icon\w*: "stars/.test(oldEl) && oldSaid.some((u) => u.kind === 'unkeyed' && /retake the library at 0\.135\.0/.test(u.why)), JSON.stringify([oldEl, oldSaid])); }
// a swap of one of the library's components (a button group's first <Button>): what the caller passes, else
// the design's own instance at its values, so the code draws what Figma draws at the swap's default; a snippet keeps its slot
{ const btn = { component: 'Btn', props: { label: { type: 'string', figma: 'Label', sets: ['label'], default: 'Go' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{label}' } }, variants: [], folder: 'btn' };
  const group = { component: 'Group', props: { button1: { type: 'instance', figma: '<Button> 1', swaps: ['button'] } }, anatomy: { root: { kind: 'container' }, button: { kind: 'instance', parent: 'root', component: 'Btn', with: { Label: 'One' } } }, variants: [], folder: 'group' };
  const lib = { Btn: btn, Group: group }, w = toElement(group, 'group', { naming: ELEMENT, library: lib }), r = toReact(group, 'group', { naming: CLASS, library: lib });
  const sw = propsOf(group, lib).find((x) => x.name === 'button1');
  // (a name given, a holder's swap to a drawing passed on by name (placedItem): marked by it in the layer's place, never
  // its words)
  ok('a swap of a library component draws the caller\'s content where given, a mark of the component it names where given a name, the design\'s instance where not',
    /\(button1 != null && typeof button1 !== "string"\) && h\("span", \{ "data-part": "button"/.test(w) && /\(typeof button1 === "string"\) && h\("span", \{ "data-part": "button", "data-icon": button1 \}\)/.test(w) && /\(button1 == null\) && placed\(parts\["[^"]*"\], renderBtn, \{ label: "One" \}, \{ "data-part": "button"/.test(w) && /\{button1 == null && \(\s*<Btn className="ds-group__button" label="One"/.test(r)
    && sw.type === 'node' && JSON.stringify(sw.placed.parts) === '["button"]' && sw.placed.component === 'Btn', w);
  // a swap layer only a variant adds (its third button at count 3): the same, under that variant's condition
  const three = { ...group, props: { ...group.props, count: { type: 'enum', values: ['2', '3'], figmaValues: ['2', '3'], default: '2', figma: 'count' }, button3: { type: 'instance', figma: '<Button> 3', swaps: ['button_3'] } },
    variants: [{ when: { count: '3' }, add: { button_3: { kind: 'instance', parent: 'root', component: 'Btn', with: { Label: 'Three' }, order: 1 } } }] };
  const w3 = toElement(three, 'group', { naming: ELEMENT, library: { ...lib, Group: three } });
  ok('a swap of a layer only a variant adds draws the design\'s instance there, where that variant holds and nothing is passed',
    /\(count === "3" && button3 == null\) && placed\(parts\["[^"]*"\], renderBtn, \{ label: "Three" \}/.test(w3) && JSON.stringify(propsOf(three, { ...lib, Group: three }).find((x) => x.name === 'button3').placed.parts) === '["button_3"]', w3);
}
// a swap that drives two layers draws the design's instance in each where nothing is passed; a variant that swaps that
// instance for another of the library's draws the other where it holds, the base's elsewhere (as the instance branch does)
{ const st = (name) => ({ component: name, props: { on: { type: 'boolean', default: false, figma: 'On' } }, anatomy: { root: { kind: 'container' } }, variants: [], folder: name.toLowerCase() });
  const two = { component: 'Two', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['a', 'b'] } }, anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', order: 0, component: 'Pic' }, b: { kind: 'instance', parent: 'root', order: 1, component: 'Pic' } }, variants: [], folder: 'two' };
  const w2 = toElement(two, 'two', { naming: ELEMENT, library: { Pic: st('Pic'), Two: two } });
  ok('a swap that drives two layers draws the design\'s instance in each where nothing is passed', (w2.match(/\(icon == null\) && placed\(parts\["[^"]*"\], renderPic, /g) || []).length === 2, w2);
  const sty = { component: 'Sty', props: { style: { type: 'enum', values: ['outlined', 'elevated'], figmaValues: ['Outlined', 'Elevated'], default: 'outlined', figma: 'Style' }, bgSwap: { type: 'instance', figma: 'Bg', swaps: ['bg'] } },
    anatomy: { root: { kind: 'container' }, bg: { kind: 'instance', parent: 'root', component: 'Outlined' } }, variants: [{ when: { style: 'elevated' }, set: { 'bg.component': 'Elevated' } }], folder: 'sty' };
  const w3 = toElement(sty, 'sty', { naming: ELEMENT, library: { Outlined: st('Outlined'), Elevated: st('Elevated'), Sty: sty } });
  ok('a swap whose instance a variant changes draws the variant\'s component where it holds, the base\'s elsewhere, where nothing is passed',
    /\(bgSwap == null && styleOption === "elevated"\) && placed\(parts\["[^"]*"\], renderElevated, /.test(w3) && /\(bgSwap == null && !\(styleOption === "elevated"\)\) && placed\(parts\["[^"]*"\], renderOutlined, /.test(w3), w3);
}
// a variant that places another of the library's components (a card's: its Elevated state at Style Elevated, for
// the base's Outlined): each where its variant holds, the base's where none does, in all three languages
{ const st = (name) => ({ component: name, props: {}, anatomy: { root: { kind: 'container' } }, variants: [], folder: name.toLowerCase(), figma: { key: `k-${name}` } });
  const card = { component: 'Card', props: { style: { type: 'enum', values: ['outlined', 'elevated', 'filled'], figmaValues: ['Outlined', 'Elevated', 'Filled'], default: 'outlined', figma: 'Style' }, show: { type: 'boolean', default: true, figma: 'Show', shows: ['bg'] } },
    anatomy: { root: { kind: 'container' }, bg: { kind: 'instance', parent: 'root', component: 'Outlined', key: 'k-Outlined' } },
    variants: [{ when: { show: false }, remove: ['bg'] }, { when: { style: 'elevated' }, set: { 'bg.component': 'Elevated', 'bg.key': 'k-Elevated' } }, { when: { style: 'filled' }, set: { 'bg.component': 'Filled', 'bg.key': 'k-Filled' } }], folder: 'card' };
  const lib = { Card: card, Outlined: st('Outlined'), Elevated: st('Elevated'), Filled: st('Filled') };
  const r = toReact(card, 'card', { naming: CLASS, library: lib }), w = toElement(card, 'card', { naming: ELEMENT, library: lib }), k = toSnippet(card, 'card', { naming: KIRBY, library: lib });
  ok('a variant that swaps a placed component draws the one it swaps in where it holds, the base\'s elsewhere',
    /\{show && styleOption === "elevated" && \(\s*<Elevated/.test(r) && /\{show && styleOption === "filled" && \(\s*<Filled/.test(r) && /\{show && !\(styleOption === "elevated"\) && !\(styleOption === "filled"\) && \(\s*<Outlined/.test(r)
    && /\(show && styleOption === "elevated"\) && placed\(parts\["[^"]*"\], renderElevated, /.test(w) && /\(show && styleOption === "filled"\) && placed\(parts\["[^"]*"\], renderFilled, /.test(w) && /\(show && !\(styleOption === "elevated"\) && !\(styleOption === "filled"\)\) && placed\(parts\["[^"]*"\], renderOutlined, /.test(w)
    && /if \(\$show && \$styleOption === 'elevated'\): \?>\s*<\?php snippet\('ds\/elevated'/.test(k) && /if \(\$show && \$styleOption === 'filled'\): \?>\s*<\?php snippet\('ds\/filled'/.test(k) && /'filled'\)\): \?>\s*<\?php snippet\('ds\/outlined'/.test(k), r);
  const combos = { ...card, variants: [{ when: { style: 'elevated', show: true }, combination: true, set: { 'bg.component': 'Elevated', 'bg.key': 'k-Elevated' } }, { when: { style: 'elevated' }, combination: true, set: { 'bg.component': 'Filled', 'bg.key': 'k-Filled' } }] };
  const rc = toReact(combos, 'card', { naming: CLASS, library: { ...lib, Card: combos } });
  ok('of two combinations that swap it, the more specific that holds is drawn, as expand stacks them', /\{styleOption === "elevated" && show && \(\s*<Elevated/.test(rc) && /\{styleOption === "elevated" && !show && \(\s*<Filled/.test(rc), rc);
  // a variant that places the part by its key alone, the part's name kept (another main of that name the library holds
  // apart, a copy deleted from the file): that main drawn where it holds, the base's elsewhere, never the base's drawn on
  const gone = { component: 'Outlined (deleted k-Old)', props: {}, anatomy: { root: { kind: 'container' } }, variants: [], folder: 'outlined-deleted-k-old', figma: { key: 'k-Old', name: 'Outlined' } };
  const keyOnly = { ...card, variants: [{ when: { style: 'elevated' }, set: { 'bg.key': 'k-Old' } }] };
  const wk = toElement(keyOnly, 'card', { naming: ELEMENT, library: { ...lib, Card: keyOnly, [gone.component]: gone } });
  ok('a variant that places a part by its key alone draws the main that key names where it holds, the base\'s elsewhere',
    /\(styleOption === "elevated"\) && placed\(parts\["bg"\], renderOutlinedDeletedKOld, /.test(wk) && /\(!\(styleOption === "elevated"\)\) && placed\(parts\["bg"\], renderOutlined, /.test(wk), wk);
  // a variant that swaps in a component the library does not hold (a status icon of its own at the error state): marked
  // where it holds, as any such instance is, never the base's component drawn on there
  const foreign = { ...card, variants: [{ when: { style: 'elevated' }, set: { 'bg.component': 'Status/Error', 'bg.key': 'k-Error' } }] };
  const rf = toReact(foreign, 'card', { naming: CLASS, library: { ...lib, Card: foreign } });
  ok('a variant that swaps in a component the library does not hold marks it where it holds, the base\'s elsewhere',
    /styleOption === "elevated" && \(\s*<span[^>]*data-icon="Status\/Error"/.test(rf) && /!\(styleOption === "elevated"\) && \(\s*<Outlined/.test(rf), rf);
  // and the other way: a base the library does not hold that a variant swaps for one it holds: the held one there, the
  // mark elsewhere
  const toHeld = { ...card, anatomy: { ...card.anatomy, bg: { ...card.anatomy.bg, component: 'Status/Info', key: 'k-Info' } }, variants: [{ when: { style: 'elevated' }, set: { 'bg.component': card.anatomy.bg.component, 'bg.key': card.anatomy.bg.key ?? null } }] };
  const rh = toReact(toHeld, 'card', { naming: CLASS, library: { ...lib, Card: toHeld } });
  ok('a base the library does not hold, swapped for one it holds, draws the held one where its variant holds, the mark elsewhere',
    /!\(styleOption === "elevated"\) && \(\s*<span[^>]*data-icon="Status\/Info"/.test(rh) && /styleOption === "elevated" && \(\s*<Outlined/.test(rh), rh);
  // (its mark says the props it is given too, as any such mark: data-with; review of 2026-12-10)
  const toHeldW = { ...toHeld, anatomy: { ...toHeld.anatomy, bg: { ...toHeld.anatomy.bg, with: { Size: 'Small' } } } };
  const rw = toReact(toHeldW, 'card', { naming: CLASS, library: { ...lib, Card: toHeldW } });
  ok('…its mark saying the props it is given (data-with)', /data-icon="Status\/Info"[^>]*data-with="\{&quot;Size&quot;:&quot;Small&quot;\}"|data-icon="Status\/Info"[^>]*data-with=\{"\{\\"Size\\":\\"Small\\"\}"\}|data-icon="Status\/Info"[^>]*data-with=/.test(rw), rw); }
const two = { component: 'Find', props: { placeholderText: { type: 'string', figma: 'Placeholder text', sets: ['label'] }, valueText: { type: 'string', default: 'Value', figma: 'Value text', sets: ['label'] }, value: { type: 'boolean', default: false, figma: 'Value' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Search' } }, variants: [{ when: { value: true }, set: { 'label.content': '{valueText}' } }], folder: 'find' };
{ const out = toElement(two, 'find', { naming: ELEMENT, library: {} });
  ok('one text two strings set is the one a variant swaps in where drawn, else the other, which draws its layer\'s words', /value \? valueText : placeholderText/.test(out) && /placeholderText = "Search"/.test(out)); }
// (2026-11-27, a field's inline style: a variant that puts the text back by adding it again, bound to the other string, a
// value where the placeholder was, draws that string there, as a set does)
{ const back = { ...two, props: { ...two.props, inline: { type: 'boolean', default: false, figma: 'Inline' } }, anatomy: { ...two.anatomy, label: { kind: 'text', parent: 'root', content: '{placeholderText}' } },
    variants: [{ when: { value: true }, remove: ['label'] }, { when: { inline: true, value: true }, add: { label: { kind: 'text', parent: 'root', content: '{valueText}' } } }] };
  const out = toElement(back, 'find', { naming: ELEMENT, library: {} });
  ok('one text two strings set, put back by a variant\'s add bound to the other, draws that other there', /\(!value \|\| inline\) && h\("span", \{ "data-part": "label" \},\s*value \? valueText : placeholderText/.test(out), out); }
const alert = { component: 'Alert', props: { tone: { type: 'enum', values: ['info', 'error'], default: 'info', figma: 'Tone' } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/info' } }, variants: [{ when: { tone: 'error' }, set: { 'icon.component': 'Icon/alert' } }], folder: 'alert' };
{ // a wrapper the library does not hold, its glyph named by its own prop and placed inside it: the glyph is marked
  const banner = { component: 'Banner', props: { tone: { type: 'enum', values: ['info', 'error'], default: 'info', figma: 'Tone' } }, folder: 'banner',
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Wrap', with: { '<icon>': 'Info', size: 'm' } }, 'icon/info': { kind: 'instance', parent: 'icon', component: 'Info' } },
    variants: [{ when: { tone: 'error' }, set: { 'icon.with': { '<icon>': 'Error', size: 'm' } }, add: { 'icon/error': { kind: 'instance', parent: 'icon', component: 'Error' } }, remove: ['icon/info'] }] };
  ok('a wrapper the library does not hold marks the glyph its own prop names and places, as its variants change it; the prop is its swap',
    toElement(banner, 'banner', { naming: ELEMENT, library: {} }).includes('"data-icon": (tone === "error") ? "Error" : "Info"') && [...swapKeysOf(banner, 'icon')].join() === '<icon>');
  const added = { ...banner, anatomy: { root: banner.anatomy.root }, variants: [{ when: { tone: 'info' }, add: { icon: banner.anatomy.icon, 'icon/info': banner.anatomy['icon/info'] } }, { when: { tone: 'error' }, add: { icon: { ...banner.anatomy.icon, with: { '<icon>': 'Error' } }, 'icon/error': { kind: 'instance', parent: 'icon', component: 'Error' } } }] };
  ok('a wrapper each variant adds at props of its own marks the glyph that variant gives it', toElement(added, 'banner', { naming: ELEMENT, library: {} }).includes('"data-icon": (tone === "error") ? "Error" : "Info"'), toElement(added, 'banner', { naming: ELEMENT, library: {} })); }
{ // another library's instance whose insides the contract records: drawn open, its frames and glyphs this component's own
  // parts, its name and props said for the reading (data-component, data-with) as a variant changes them; one nested in
  // it opens too; a held one, one a prop swaps, and one inside a held one stay closed (2026-11-27: a library's icons,
  // drawn as marks, left 341 rows to code, inside-foreign)
  const tag = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Glyph' } } };
  const chip = { contract: 1, component: 'Chip', props: { tone: { type: 'enum', values: ['info', 'error'], default: 'info', figma: 'Tone' }, glyph: { type: 'instance', figma: 'Glyph', swaps: ['swapped'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 } },
      icon: { kind: 'instance', parent: 'root', order: 0, component: 'Status', key: 'k1', with: { Size: 'small' }, layout: { direction: 'row', padding: { top: 2, end: 2, bottom: 2, start: 2 } }, width: 20, height: 20 },
      'icon/inner': { kind: 'instance', parent: 'icon', order: 0, component: 'Glyph', key: 'k2', width: 16, height: 16 },
      'icon/inner/vector': { kind: 'graphic', parent: 'icon/inner', order: 0, width: 16, height: 16, background: 'Fill/info' },
      swapped: { kind: 'instance', parent: 'root', order: 1, component: 'Other', width: 16, height: 16 },
      'swapped/vector': { kind: 'graphic', parent: 'swapped', order: 0, background: 'Fill/info' },
      tag: { kind: 'instance', parent: 'root', order: 2, component: 'Tag' },
      'tag/mark': { kind: 'instance', parent: 'tag', order: 0, component: 'Glyph', width: 8, height: 8 },
      'tag/mark/vector': { kind: 'graphic', parent: 'tag/mark', order: 0 },
      plain: { kind: 'instance', parent: 'root', order: 3, component: 'Glyph', width: 16, height: 16 }, 'plain/vector': { kind: 'graphic', parent: 'plain', order: 0, background: 'Fill/info' } },
    variants: [{ when: { tone: 'error' }, set: { 'icon.with': { Size: 'large' }, 'icon.name': 'Error icon', 'icon/inner/vector.background': 'Fill/error' } }] };
  const lib = { Tag: tag, Chip: chip };
  ok('another library\'s instance with recorded insides opens, one nested in it too; a held one and one inside a held one stay closed; an icon with one glyph opens like the rest; one a prop swaps opens as that swap\'s fallback',
    [...foreignOpened(chip, lib)].sort().join() === 'icon,icon/inner,plain,swapped' && openForeign(chip, lib).anatomy.icon.kind === 'container' && openForeign(chip, lib).anatomy.swapped.fallback === true && !openForeign(chip, lib).anatomy.icon.fallback && openForeign(openForeign(chip, lib), lib) === openForeign(chip, lib));
  const el = toElement(chip, 'chip', { naming: ELEMENT, library: lib });
  ok('…drawn as frames of this component\'s own, its name, key and props said as a variant changes them, its glyph a part; said a gap, the glyph a box',
    el.includes('"data-component": "Status", "data-key": "k1", "data-with": (tone === "error") ? "{\\"Size\\":\\"large\\"}" : "{\\"Size\\":\\"small\\"}"') && /"data-part": "inner", "data-component": "Glyph", "data-key": "k2" \},\s*h\("span", \{ "data-part": "icon-inner-vector"/.test(el)
      && /Status, another library's, drawn from the layers the design records \(a glyph as a box of its size and colour\)/.test(el) && /"data-part": "swapped", "data-icon": glyph/.test(el), el);
  // (2026-12-11, S2 F24: the default a swap draws, its layers recorded, was a mark, so its insides and props were left to
  // code, inside-foreign and foreign-own; drawn open where the caller passes nothing but that default, as a <slot>'s own
  // content is its fallback, the caller's mark elsewhere, never saying the default's component)
  ok('…one a prop swaps drawn open where the caller passes nothing but its default, the caller\'s mark elsewhere',
    /\(glyph == null \|\| glyph === "Other"\) && h\("div", \{ "data-part": "swapped", "data-component": "Other" \},\s*h\("span", \{ "data-part": "swapped-vector"/.test(el)
      && /\(!\(glyph == null \|\| glyph === "Other"\)\) && h\("span", \{ "data-part": "swapped", "data-icon": glyph \}/.test(el), el);
  { // (the hand-written markup guard: the fallback's own box is styled as the mark it was, so a project's own mark under
    // that hook, or the caller's glyph, renders as before; only the insides, which no mark holds, gain rules. A glyph
    // with a stroke, which keeps its own paint, leaves the icon's colour the glyph's)
    const own = (css, part) => css.split('}').filter((r) => new RegExp(`\\[data-part="${part}"\\] \\{`).test(r)).map((r) => r.trim()).join('}\n');
    const stroked = { ...chip, anatomy: { ...chip.anatomy, swapped: { ...chip.anatomy.swapped, layout: { direction: 'row', padding: { top: 2, end: 2, bottom: 2, start: 2 } }, width: 'hug', height: 'hug' }, 'swapped/vector': { ...chip.anatomy['swapped/vector'], width: 12, height: 12, border: { color: 'Fill/info', width: 1, align: 'inside' } } } };
    const opened = toCss(stroked, 'chip', { naming: ELEMENT, library: { Tag: tag, Chip: stroked } });
    // (as a closed mark's: hugging, its glyph's paint kept to its content box, at least the glyph's size (markRoom), its colour the glyph's)
    const mark = ['display: flex;', 'padding: 0.125rem;', 'inline-size: fit-content;', 'block-size: fit-content;', 'mask-origin: content-box;', 'box-sizing: content-box;', 'min-inline-size: 0.75rem;', 'min-block-size: 0.75rem;', 'color: var(--fill-info);'];
    ok('…its own box styled as the mark it was (a project\'s own mark under that hook renders as before), its colour the glyph\'s, its insides alone new; nothing said unwritten',
      mark.every((d) => own(opened, 'swapped').includes(d)) && /\[data-part="swapped-vector"\] \{[^}]*background: var\(--fill-info\)/.test(opened) && !/fallback on/.test(opened), own(opened, 'swapped'));
  }
  { // (review: a swap some holder fills with a held component is content (swapOf's node): its default drawn open where
    // nothing or that default is passed, the content passed or the glyph named elsewhere, the mark saying no component;
    // and a component whose one box is that fallback stays phrasing, a span, as its mark was)
    const one = { contract: 1, component: 'Pip', props: { a: { type: 'instance', figma: 'A', swaps: ['swapped'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, swapped: { kind: 'instance', parent: 'root', component: 'Other', width: 16, height: 16 }, 'swapped/vector': { kind: 'graphic', parent: 'swapped', background: 'Fill/info' } }, variants: [] };
    const cal = { contract: 1, component: 'Forms/Cal', figma: { key: 'k-cal' }, props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', content: 'x' } }, variants: [] };
    const sel = { contract: 1, component: 'Sel', props: {}, anatomy: { root: { kind: 'container' }, pip: { kind: 'instance', parent: 'root', component: 'Pip', with: { A: 'Cal' }, withKeys: { A: 'k-cal' } }, cal: { kind: 'instance', parent: 'pip', component: 'Forms/Cal', key: 'k-cal' } }, variants: [] };
    const ne = toElement(one, 'pip', { naming: ELEMENT, library: { Pip: one, 'Forms/Cal': cal, Sel: sel } }), pe = toElement(one, 'pip', { naming: ELEMENT, library: { Pip: one } });
    ok('…a swap that takes content draws its default open where nothing or that default is passed, the mark naming no component elsewhere; a component whose one box is that fallback stays phrasing, its frame a span',
      /\(a == null \|\| a === "Other"\) && h\("span", \{ "data-part": "swapped", "data-component": "Other" \},\s*h\("span", \{ "data-part": "vector"/.test(ne) && /\(typeof a === "string" && a !== "Other"\) && h\("span", \{ "data-part": "swapped", "data-icon"/.test(ne)
        && /h\("span", \{ "data-part": "swapped", "data-component": "Other" \}/.test(pe), `${ne}\n${pe}`);
    // (after && in JSX comes JavaScript: braces there would make what the caller passes an object React refuses)
    const re = toReact(one, 'pip', { naming: CLASS, library: { Pip: one, 'Forms/Cal': cal, Sel: sel } });
    ok('…and in JSX what the caller passes, drawn under a condition, has no braces of its own', /typeof a !== "string"\)? && \(\s*a\s*\)\}/.test(re) && !/&& \(\s*\{/.test(re), re);
    // (the holder's value matched by the key it records, never by the name, the page left off, it shares with Forms/Cal; one
    // with no key, a walk before snapshot 0.135.0, takes no one component: drawn as an icon, the swap said unkeyed)
    const oldSel = { ...sel, anatomy: { ...sel.anatomy, pip: { ...sel.anatomy.pip, withKeys: undefined } } };
    const oldLib = { Pip: one, 'Forms/Cal': cal, Sel: oldSel }, oe = toElement(one, 'pip', { naming: ELEMENT, library: oldLib });
    ok('a holder\'s swap value with no key makes no content of the swap: an icon, said unkeyed with the retake',
      !/typeof a === "string" && a !== "Other"/.test(oe) && /\(!\(a == null \|\| a === "Other"\)\) && h\("span", \{ "data-part": "swapped", "data-icon": a \}/.test(oe) && unsaidIn(one, { library: oldLib }).some((u) => u.kind === 'unkeyed' && u.at === 'props.a' && /Sel: Cal/.test(u.why)), oe);
  }
  { // (a variant that hands the layer back from the prop draws it open there whatever is passed, its props said there)
    const flag = { contract: 1, component: 'Flag', props: { tone: { type: 'enum', values: ['plain', 'ok'], default: 'plain', figma: 'Tone' }, glyph: { type: 'instance', figma: 'Glyph', swaps: ['icon'] } },
      anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Wrap', with: { '<icon>': 'Image' }, swappedBy: 'glyph', width: 16, height: 16 },
        'icon/image': { kind: 'instance', parent: 'icon', component: 'Image', width: 16, height: 16 }, 'icon/image/glyph': { kind: 'graphic', parent: 'icon/image', width: 16, height: 16, background: 'C/a' } },
      variants: [{ when: { tone: 'ok' }, set: { 'icon.swappedBy': null, 'icon.with': { '<icon>': 'Done' } }, remove: ['icon/image'], add: { 'icon/done': { kind: 'instance', parent: 'icon', component: 'Done', width: 16, height: 16 }, 'icon/done/glyph': { kind: 'graphic', parent: 'icon/done', width: 16, height: 16, background: 'C/b' } } }] };
    const fe = toElement(flag, 'flag', { naming: ELEMENT, library: { Flag: flag } });
    ok('…and where a variant hands the layer back from the prop, whatever is passed, its props and its own glyph said there',
      /\(tone === "ok" \|\| glyph == null \|\| glyph === "Wrap"\) && h\("div", \{ "data-part": "icon", "data-component": "Wrap", "data-with": \(tone === "ok"\) \? "\{\\"<icon>\\":\\"Done\\"\}" : "\{\\"<icon>\\":\\"Image\\"\}" \}/.test(fe)
        && /\(tone === "ok"\) && h\("div", \{ "data-part": "done", "data-component": "Done" \}/.test(fe) && /\(!\(tone === "ok" \|\| glyph == null \|\| glyph === "Wrap"\)\) && h\("span", \{ "data-part": "icon", "data-icon": glyph \}/.test(fe), fe);
  }
  const css = toCss(chip, 'chip', { naming: ELEMENT, library: lib });
  ok('…and styled by the sheet as its own: the frame\'s padding, the glyph\'s size and fill, as a variant changes it; its key and mark no unwritten field',
    /\[data-part="icon"\] \{[^}]*padding: 0\.125rem/.test(css) && /\[data-part="icon-inner-vector"\] \{[^}]*block-size: 1rem;[^}]*background: var\(--fill-info\)/.test(css) && /\[tone="error"\]\) > [^{]*\[data-part="icon-inner-vector"\] \{\s*background: var\(--fill-error\)/.test(css) && !/key on|foreign on/.test(css), css);
  const m = toParity(chip, 'chip', { naming: ELEMENT, library: lib, framework: 'web-components' });
  ok('…read by its own hooks', m.layers['Icon > Inner > Vector'] === 'ds-chip > [data-part="icon"] > [data-part="inner"] > [data-part="icon-inner-vector"]' && m.layers['Swapped > Vector'] === 'ds-chip > [data-part="swapped"] > [data-part="swapped-vector"]', JSON.stringify(m.layers['Swapped > Vector']));
  // (an enum's default by the attribute its element always carries, as every other value: a placed chip set back to
  // its own default inside a holder that places another tone is read off that attribute, never left absent and held to
  // the holder's own)
  ok('…an enum\'s default value asks for the arg its element carries, as every other value does', JSON.stringify(m.axes.Tone) === JSON.stringify({ Info: { tone: 'info' }, Error: { tone: 'error' } }) && axisValueOf(m.axes.Tone, { tone: 'info' }) === 'Info' && /tone: tone/.test(toElement(chip, 'chip', { naming: ELEMENT, library: lib })), JSON.stringify(m.axes));
  { // (an interaction prop's default by its attribute too, where the element carries the state as one (two states no
    // pointer forces: rest, loading): a placed button set back to rest inside a holder that places it loading is read
    // off it; a prop whose only other value a pointer forces keeps its default as the absence of that state)
    const bt = { contract: 1, component: 'Btn', props: { state: { type: 'enum', values: ['rest', 'loading', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container' } } };
    const ax = toParity(bt, 'btn', { naming: ELEMENT, library: { Btn: bt }, framework: 'web-components' }).axes.State;
    const lk = { ...bt, component: 'Lk', props: { state: { ...bt.props.state, values: ['rest', 'hover'] } } };
    const ln = toParity(lk, 'lk', { naming: ELEMENT, library: { Lk: lk }, framework: 'web-components' }).axes.State;
    ok('…an interaction prop\'s default asks for the state attribute its element carries; one only a pointer moves stays the absence of it',
      JSON.stringify(ax.Rest) === JSON.stringify({ state: 'rest' }) && axisValueOf(ax, { state: 'rest' }) === 'Rest' && axisValueOf(ax, { state: 'loading' }) === 'Loading' && JSON.stringify(ln.Rest) === '{}', JSON.stringify({ ax, ln }));
  }
  { // (a placed select its holder forces to hover, on this mapping: the axis's default word from its contract (axisDefault)
    // lets the forced state beat the default alone, and every arg the mapping names (mappingArgs) keeps data-appearance
    // from being read as the state; from-code reads placed components so)
    const sel = { contract: 1, component: 'Sel', props: { state: { type: 'enum', values: ['default', 'hover', 'focus', 'disabled'], default: 'default', role: 'interaction', pointer: ['hover', 'focus'], figma: 'State' }, appearance: { type: 'enum', values: ['default', 'subtle'], default: 'default', figma: 'Appearance' } }, anatomy: { root: { kind: 'container' } } };
    const axes = toParity(sel, 'sel', { naming: ELEMENT, library: { Sel: sel }, framework: 'web-components' }).axes;
    const taken = mappingArgs(Object.values(axes)), dflt = axisDefault(sel, 'State', axes.State);
    ok('…a placed select forced to hover reads hover over its state\'s default, never data-appearance as its state', dflt === 'Default' && taken.has('state') && taken.has('appearance') && !taken.has('pseudo')
      && axisValueOf(axes.State, { state: 'default', 'data-appearance': 'default' }, false, 'hover', null, { dflt, taken }) === 'Hover'
      && axisValueOf(axes.State, { state: 'disabled' }, false, 'hover', null, { dflt, taken }) === 'Disabled'
      && axisValueOf(axes.State, { 'data-appearance': 'default' }, false, null, null, { dflt, taken }) === undefined
      && !carries({ 'data-appearance': 'default' }, 'state', 'default', taken), JSON.stringify({ axes, dflt, taken: [...taken] }));
    ok('…and a combinations mapping\'s args, bare or under args, are the mapping\'s too, never on or args itself',
      JSON.stringify([...mappingArgs([{ 'Size=S, Tone=Info': { args: { size: 's', tone: 'info' }, on: 'x' }, 'Size=M': { size: 'm' } }])].sort()) === JSON.stringify(['size', 'tone'])); }
  { // (a part a variant adds under the name a part of the base already has, a shortcut's second icon: the path is the
    // first one's, as the store spells it plainly, never taken over by the later one)
    const sc = { contract: 1, component: 'Shortcut', props: { two: { type: 'boolean', default: false, figma: 'Show Icon 2', shows: ['showIcon2Icon'] } },
      anatomy: { root: { kind: 'container' }, icon: { kind: 'graphic', parent: 'root', name: 'Icon', width: 16, height: 16, background: 'C/a' } },
      variants: [{ when: { two: true }, add: { showIcon2Icon: { kind: 'graphic', parent: 'root', name: 'Icon', width: 16, height: 16, background: 'C/a' } } }] };
    const L = toParity(sc, 'shortcut', { naming: ELEMENT, library: { Shortcut: sc }, framework: 'web-components' }).layers;
    ok('a part a variant adds under a base part\'s name leaves that name\'s path to the base part', L.Icon === 'ds-shortcut > [data-part="icon"]', JSON.stringify(L));
    // (one first held only as a skip, a part a pointer state with no pseudo-class draws: the later part's selector takes the path)
    const sk = { contract: 1, component: 'Shortcut', props: { state: { type: 'enum', values: ['rest', 'dragged'], default: 'rest', figma: 'State', role: 'interaction', pointer: ['dragged'] }, two: { type: 'boolean', default: false, figma: 'Show Icon 2', shows: ['showIcon2Icon'] } },
      anatomy: { root: { kind: 'container' } },
      variants: [{ when: { state: 'dragged' }, add: { icon: { kind: 'graphic', parent: 'root', name: 'Icon', width: 16, height: 16, background: 'C/a' } } }, { when: { two: true }, add: { showIcon2Icon: { kind: 'graphic', parent: 'root', name: 'Icon', width: 16, height: 16, background: 'C/a' } } }] };
    const L2 = toParity(sk, 'shortcut', { naming: ELEMENT, library: { Shortcut: sk }, framework: 'web-components' }).layers;
    ok('…and a selector takes a path a skip held first', L2.Icon === 'ds-shortcut > [data-part="show-icon2-icon"]', JSON.stringify(L2));
  }
  ok('…without a library the markup opens nothing, though none would be held (every instance with insides opens)', !toElement(chip, 'chip', { naming: ELEMENT, library: {} }).includes('data-component') && [...foreignOpened(chip, {})].sort().join() === 'icon,icon/inner,plain,swapped,tag,tag/mark');
  // (2026-11-27, review: a held one a variant swaps for another library's, its layers recorded there (a status icon of its
  // own at the error state), is opened in that variant alone, a frame where it holds, the held one elsewhere)
  const note = { contract: 1, component: 'Note', props: { tone: { type: 'enum', values: ['info', 'error'], default: 'info', figma: 'Tone' } },
    anatomy: { root: { kind: 'container' }, st: { kind: 'instance', parent: 'root', component: 'Tag', width: 20, height: 20 } },
    variants: [{ when: { tone: 'error' }, set: { 'st.component': 'Err', 'st.key': 'k7', 'st.with': null }, add: { 'st/glyph': { kind: 'graphic', parent: 'st', order: 0, width: 16, height: 16, background: 'C/err' } } }] };
  const lib2 = { Tag: tag, Note: note }, on = openForeign(note, lib2), errSet = on.variants[0].set, nel = toElement(note, 'note', { naming: ELEMENT, library: lib2 });
  ok('…a held one a variant swaps for another library\'s with recorded layers opens in that variant alone: a frame there, its component and key said there, the held one elsewhere',
    [...foreignOpened(note, lib2)].join() === 'st' && on.anatomy.st.kind === 'instance' && errSet['st.kind'] === 'container' && errSet['st.foreign'] === true
      && /\(tone === "error"\) && h\("(div|span)", \{ "data-part": "st", "data-component": "Err", "data-key": "k7" \}/.test(nel) && /placed\(parts\["st"\], renderTag, \{  \}, \{ "data-part": "st" \}\)/.test(nel) && !/data-with/.test(nel) && /renderTag|ds-tag/.test(nel)
      // (and no branch that never holds: the swap the frame stands for is never also a mark, nor its test said twice, nor
      // its attributes asked again inside the frame or on the held one, where the answer is known)
      && !/data-icon/.test(nel) && !/!\(tone === "error"\) && !\(tone === "error"\)/.test(nel) && (nel.match(/tone === "error"\) && /g) || []).length === 1, nel);
  // (review: a narrower variant laid over it that swaps the held one back is the held one again there, never left a frame)
  const back = { ...note, props: { ...note.props, big: { type: 'boolean', default: false, figma: 'Big' } }, variants: [...note.variants, { when: { tone: 'error', big: true }, set: { 'st.component': 'Tag', 'st.key': null }, combination: true }] };
  const bs = openForeign(back, { Tag: tag, Note: back }).variants[1].set, bx = expand(openForeign(back, { Tag: tag, Note: back }), { tone: 'error', big: true }).st;
  ok('…and a narrower variant that swaps the held one back draws it again there: an instance, not another library\'s', bs['st.kind'] === 'instance' && bs['st.foreign'] === false && bx.kind === 'instance' && bx.component === 'Tag' && !bx.foreign, JSON.stringify(bs));
  // (second review: only a variant laid over the opener says it back; one beside it, at another value, setting the held
  // component, is left as the design says it)
  const beside = { ...back, variants: [...back.variants, { when: { big: true }, set: { 'st.component': 'Tag' } }] };
  const ss = openForeign(beside, { Tag: tag, Note: beside }).variants[2].set;
  ok('…a variant beside the opener that sets the held component is left as the design says it', !('st.kind' in ss) && !('st.foreign' in ss), JSON.stringify(ss));
  // (2026-12-19: a held one a variant places by its key alone, the part's name kept, at a key no library holds, the layers
  // the base records under it: opened there, its words the base's, the key and props said; the held one elsewhere, and
  // again where a narrower variant sets the held key back)
  const tagK = { ...tag, figma: { key: 'kT' } };
  const pick = { contract: 1, component: 'Pick', props: { tone: { type: 'enum', values: ['info', 'error'], default: 'info', figma: 'Tone' }, big: { type: 'boolean', default: false, figma: 'Big' } },
    anatomy: { root: { kind: 'container' }, st: { kind: 'instance', parent: 'root', component: 'Tag', key: 'kT', with: { Size: 'Large' } }, 'st/word': { kind: 'text', parent: 'st', order: 0, content: 'Zone' } },
    variants: [{ when: { tone: 'error' }, set: { 'st.key': 'kX' } }, { when: { tone: 'error', big: true }, set: { 'st.key': 'kT' }, combination: true }] };
  const pl = { Tag: tagK, Pick: pick }, po = openForeign(pick, pl), pel = toElement(pick, 'pick', { naming: ELEMENT, library: pl });
  ok('…a held one a variant places at a key no library holds, its layers in the base, opens there: its key, props and the base\'s words said; held elsewhere and where the key is set back',
    [...foreignOpened(pick, pl)].join() === 'st' && po.anatomy.st.kind === 'instance' && po.variants[0].set['st.kind'] === 'container' && po.variants[0].set['st.foreign'] === true && po.variants[1].set['st.kind'] === 'instance'
      && /"data-key": "kX"/.test(pel) && /"data-with": "\{\\"Size\\":\\"Large\\"\}"/.test(pel) && /"Zone"/.test(pel) && /placed\(parts\["st"\], renderTag/.test(pel), pel);
  // (and where that variant also names the component, as a reading does: the held one by the library's label, the
  // unheld one by its own name; the key no library holds decides, never the name)
  const named = { ...pick, anatomy: { ...pick.anatomy, st: { ...pick.anatomy.st, component: 'Tag (remote kT)' } },
    variants: [{ when: { tone: 'error' }, set: { 'st.component': 'Tag', 'st.key': 'kX' } }, { when: { tone: 'error', big: true }, set: { 'st.component': 'Tag (remote kT)', 'st.key': 'kT' }, combination: true }] };
  ok('…and where that variant names the component beside the key no library holds, as a reading says it: opened the same',
    [...foreignOpened(named, { Tag: tagK, Pick: named })].join() === 'st', JSON.stringify([...foreignOpened(named, { Tag: tagK, Pick: named })]));
  // (and a deleted main's label, as a store keeps one held apart, the same)
  const gone = { ...named, anatomy: { ...named.anatomy, st: { ...named.anatomy.st, component: 'Tag (deleted abc123)' } }, variants: [named.variants[0]] };
  ok('…and where the held one carries a deleted main\'s label, opened the same', [...foreignOpened(gone, { 'Tag (deleted abc123)': tagK, Pick: gone })].join() === 'st', JSON.stringify([...foreignOpened(gone, { 'Tag (deleted abc123)': tagK, Pick: gone })]));
  // (a swap there to a component of another name stays a swap: never opened, the held one's layers never drawn as its insides)
  const other = { ...named, variants: [{ when: { tone: 'error' }, set: { 'st.component': 'Badge', 'st.key': 'kX' } }] };
  ok('…but a swap at that key to a component of another name is never opened', foreignOpened(other, { Tag: tagK, Pick: other }).size === 0, JSON.stringify([...foreignOpened(other, { Tag: tagK, Pick: other })]));
}
{ // a placed component's swap property, given a component of the library's by key (not a drawing alone): placedAs
  // resolves it, so placed and design name one component, but the placed one's markup draws no component from the value:
  // drawn in the part's place. 2026-12-20: a tag's popover item's slot, swapped to a definition item, drawn as the empty slot
  const slot = { component: 'Slot', figma: { key: 'k-slot' }, props: {}, anatomy: { root: { kind: 'container' }, hint: { kind: 'text', parent: 'root', content: 'Swap me' } }, variants: [] };
  const def = { component: 'Def', figma: { key: 'k-def' }, props: { text: { type: 'text', figma: 'Text', default: 'x' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{text}' } }, variants: [] };
  const item = { component: 'Item', figma: { key: 'k-item' }, props: { swap: { type: 'instance', figma: 'Swap slot', swaps: ['body/slot'] } },
    anatomy: { root: { kind: 'container' }, body: { kind: 'container', parent: 'root' }, 'body/slot': { kind: 'instance', parent: 'body', component: 'Slot', key: 'k-slot', swappedBy: 'swap' } }, variants: [] };
  const mainOf = (n, k) => [slot, def, item].find((x) => (k ? x.figma.key === k : x.component === n)) || null;
  const a = (v, k) => ({ root: { kind: 'container' }, it: { kind: 'instance', parent: 'root', component: 'Item', key: 'k-item', with: { 'Swap slot': v }, withKeys: { 'Swap slot': k } },
    'it/body': { kind: 'container', parent: 'it' }, 'it/body/def': { kind: 'instance', parent: 'it/body', component: v, key: k }, ...(v === 'Def' && { 'it/body/def/label': { kind: 'text', parent: 'it/body/def', content: 'Hi' } }) });
  ok('a swap property given a component of the library\'s by key draws that component in the part\'s place', (insideOf(a('Def', 'k-def'), 'it', mainOf).slot || {}).render === def, JSON.stringify(insideOf(a('Def', 'k-def'), 'it', mainOf)));
  ok('…and given its own default, draws nothing in its place', !(insideOf(a('Slot', 'k-slot'), 'it', mainOf).slot || {}).render, JSON.stringify(insideOf(a('Slot', 'k-slot'), 'it', mainOf)));
  // (two props swapping one layer: the value read is the prop its layer names, swappedBy, never the first listed)
  const two = { ...item, props: { other: { type: 'instance', figma: 'Other slot', swaps: ['body/slot'] }, ...item.props } }, mainOf2 = (n, k) => (n === 'Item' || k === 'k-item' ? two : mainOf(n, k));
  const b = { ...a('Slot', 'k-slot'), it: { ...a('Slot', 'k-slot').it, with: { 'Other slot': 'Def', 'Swap slot': 'Slot' }, withKeys: { 'Other slot': 'k-def', 'Swap slot': 'k-slot' } } };
  ok('…with two props swapping that layer, the one its layer names (swappedBy) is read: its own default, nothing drawn', !(insideOf(b, 'it', mainOf2).slot || {}).render, JSON.stringify(insideOf(b, 'it', mainOf2)));
}
{ // a component the library does not hold, swapped in where no prop swaps it: its look and the limits of its size inline
  const tile ={ component: 'Tile', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const cell = { component: 'Cell', props: {}, anatomy: { root: { kind: 'container' }, slot: { kind: 'instance', parent: 'root', component: 'Tile' } }, variants: [] };
  const mainOf = (n) => ({ Tile: tile, Cell: cell })[n] || null;
  const a = { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', component: 'Cell' }, 'cell/slot': { kind: 'instance', parent: 'cell', component: 'Foreign', minWidth: 24, maxWidth: 24, radius: 3 } };
  const r = ((insideOf(a, 'cell', mainOf).slot || {}).render || {}).attrs || {};
  ok('a component swapped in that the library does not hold carries the limits of its size inline, beside its look', /min-inline-size: 1\.5rem/.test(r.style) && /max-inline-size: 1\.5rem/.test(r.style) && /border-radius: 3px/.test(r.style), JSON.stringify(r));
  // (2026-11-27, review: one whose layers the design records (a table cell's icon tile, swapped for another library's)
  // is drawn open in that part's place, its layout and layers said, its component, key and props for the reading)
  const b = { ...a, 'cell/slot': { kind: 'instance', parent: 'cell', component: 'Foreign', key: 'k9', with: { Size: '24' }, layout: { direction: 'row', align: 'center', crossAlign: 'center', gap: 0, padding: { top: 4, end: 4, bottom: 4, start: 4 } }, width: 24, height: 24 },
    'cell/slot/glyph': { kind: 'graphic', parent: 'cell/slot', order: 0, width: 16, height: 16, background: 'C/icon' } };
  // (which ones, openForeign says, the one rule eval measures by: listed, its kind kept; one the held cell draws there
  // itself, Tile in its own slot, stays closed)
  const host = { component: 'Host', props: {}, anatomy: b, variants: [] }, hostLib = { Cell: cell, Tile: tile, Host: host };
  const opened = foreignOpened(host, hostLib), kept = foreignOpened({ ...host, anatomy: { ...b, 'cell/slot': { ...b['cell/slot'], component: 'Tile' } } }, hostLib);
  const seen = new Set(), node = ((insideOf(b, 'cell', mainOf, { seen, opened }).slot || {}).render || {}).node;
  ok('…one whose layers the design records is drawn open in its place: a frame of its layout, its glyph a box, its component, key and props said',
    [...opened].join() === 'cell/slot' && openForeign(host, hostLib).anatomy['cell/slot'].kind === 'instance' && !kept.size && !!node && node.tag === 'div' && node.attrs['data-component'] === 'Foreign' && node.attrs['data-key'] === 'k9' && node.attrs['data-with'] === '{"Size":"24"}' && /display: flex/.test(node.attrs.style) && /padding: 0\.25rem/.test(node.attrs.style)
      && node.kids.length === 1 && /background: var\(--c-icon\)/.test(node.kids[0].attrs.style) && seen.has('cell/slot/glyph'), JSON.stringify(node));
  // (2026-11-28, a table cell's icon tile: the modes the design sets on the one drawn open are on it, as a part's are)
  const tinted = { ...b, 'cell/slot': { ...b['cell/slot'], modes: { 'tile-tone': 'blue-bold' } } };
  const tn = ((insideOf(tinted, 'cell', mainOf, { opened }).slot || {}).render || {}).node;
  ok('…and carries the variable modes the design sets on it, each as the token build\'s attribute', !!tn && tn.attrs['data-tile-tone'] === 'blue-bold', JSON.stringify(tn && tn.attrs));
  // (toolkit-standard §D 15: what the contract does not record of such a layer is in no sheet, so the markup says it)
  const far = { ...b, 'cell/slot/glyph': { ...b['cell/slot/glyph'], position: 'absolute', absolute: { x: 3, y: 2 }, constraints: { horizontal: 'max', vertical: 'min' } } };
  const fg = [], fu = [], fn = [0, 1].map(() => ((insideOf(far, 'cell', mainOf, { opened, gaps: fg, unsaid: fu }).slot || {}).render || {}).node)[0];
  ok('…a layer in it pinned to an end the contract does not record is given no inset there, and said once in the file\'s gaps',
    !!fn && !/inset-inline/.test(fn.kids[0].attrs.style) && /inset-block-start: 0\.125rem/.test(fn.kids[0].attrs.style) && fg.length === 1 && fu.length === 1 && fu[0].at === 'cell/slot/glyph.absolute.end' && fu[0].kind === 'not-recorded', JSON.stringify([fn && fn.kids, fg, fu]));
  // (2026-11-28, a checkbox group's row: a part of the placed component the design puts in another mode carries it over
  // the part's own; one at the part's own modes carries nothing)
  const box = { component: 'Box', props: {}, anatomy: { root: { kind: 'container' }, row: { kind: 'container', parent: 'root', order: 0, modes: { ai: 'no-ai' } } }, variants: [] };
  const boxOf = (n) => ({ Box: box })[n] || null;
  const group = (modes) => ({ root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Box' }, 'box/row': { kind: 'container', parent: 'box', order: 0, ...(modes && { modes }) } });
  ok('a part of a placed component the design puts in another mode carries that mode over its own', ((insideOf(group({ ai: 'layer-only' }), 'box', boxOf).row || {}).attrs || {})['data-ai'] === 'layer-only');
  ok('…and one at its own modes, or none said, carries nothing', !insideOf(group({ ai: 'no-ai' }), 'box', boxOf).row && !insideOf(group(null), 'box', boxOf).row);
  // (2026-12-18, a time picker's select menu two deep: an instance that states no layout lays its insides out as its
  // component's root does, derive's OWN, so a part filling across that column is styled as its own sheet styles it, never
  // grown down it by a row the instance was taken to be; nested, `sheet` false, as a placed component's placed one is)
  const col = { component: 'Col', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, items: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row' }, width: 'fill', height: 'hug' } }, variants: [] };
  const colOf = (n) => ({ Col: col })[n] || null;
  const two = { root: { kind: 'container' }, base: { kind: 'instance', parent: 'root', component: 'Col', width: 'fill', height: 'hug' }, 'base/items': { kind: 'container', parent: 'base', order: 0, layout: { direction: 'row' }, width: 'fill', height: 'hug' } };
  const st = (x) => (((insideOf(x, 'base', colOf, { sheet: false }).items || {}).attrs) || {}).style;
  ok('a part filling across a placed instance that states no layout is styled as its component\'s column lays it out: no grow down it', st(two) === undefined, st(two));
  ok('…and one whose instance states a row of its own grows along it', /flex: 1 1 0/.test(st({ ...two, base: { ...two.base, layout: { direction: 'row' } } }) || ''), st({ ...two, base: { ...two.base, layout: { direction: 'row' } } }));
  // (2026-12-19, a tag's overflow popover listing its names one per line: the words an instance passes a placed component's
  // text property keep newlines its default does not, so the placed sheet, written from the default, collapses them; the
  // override says the white space, nested, `sheet` false, as a placed component's placed one is)
  const tip = { component: 'Tip', props: { label: { type: 'string', default: 'Tip', sets: ['words'] } }, anatomy: { root: { kind: 'container' }, words: { kind: 'text', parent: 'root', order: 0, width: 'hug', height: 'hug', autoResize: 'width_and_height', content: '{label}' } }, variants: [] };
  const tipOf = (n) => ({ Tip: tip })[n] || null;
  const said2 = { root: { kind: 'container' }, tip: { kind: 'instance', parent: 'root', component: 'Tip', with: { label: 'A\nB' } }, 'tip/words': { kind: 'text', parent: 'tip', order: 0, width: 'hug', height: 'hug', autoResize: 'width_and_height', content: 'A\nB' } };
  const ws = (x) => (((insideOf(x, 'tip', tipOf, { sheet: false }).words || {}).attrs) || {}).style || '';
  ok('words an instance passes a placed text, keeping newlines its default does not, say their white space over the placed sheet\'s', /white-space: pre\b/.test(ws(said2)), ws(said2));
  ok('…and words with none say nothing of it', !/white-space/.test(ws({ ...said2, tip: { ...said2.tip, with: { label: 'A B' } }, 'tip/words': { ...said2['tip/words'], content: 'A B' } })));
  // (second review: its layers are read by their own hooks under the part's, toParity's `added`)
  const pm = toParity(host, 'host', { naming: ELEMENT, library: hostLib, framework: 'web-components' }).layers, gk = Object.keys(pm).find((k) => /Glyph$/.test(k));
  ok('…and its layers are mapped, read by their own hooks under the part it stands in', !!gk && typeof pm[gk] === 'string' && /\[data-part="glyph"\]$/.test(pm[gk]), JSON.stringify(pm));
  // (2026-11-27: one the held component swaps by a prop of its own is what the instance passes it, never opened: a text
  // field's error icon button, Icon: error, opened its icon)
  const swapping = { ...cell, props: { tile: { type: 'instance', figma: 'Tile', swaps: ['slot'] } } };
  ok('…one a prop of the held component swaps stays closed, passed as that prop', !foreignOpened(host, { ...hostLib, Cell: swapping }).size);
  // (and found by its place, renamed for the component swapped in: a notification's close button, Swap icon: Close, its
  // add icon's place)
  const renamed = { ...host, anatomy: { root: b.root, cell: b.cell, 'cell/close': { ...b['cell/slot'] }, 'cell/close/glyph': { ...b['cell/slot/glyph'], parent: 'cell/close' } } };
  ok('…found by its place too, renamed for what was swapped in', !foreignOpened(renamed, { ...hostLib, Cell: swapping, Host: renamed }).size && foreignOpened(renamed, { ...hostLib, Host: renamed }).size === 1);
  // (2026-11-27: and one the held component draws at a variant of its own, a status icon's info glyph at Status: Info, is
  // its own: never opened)
  const status = { component: 'Status', props: { status: { type: 'enum', values: ['failed', 'info'], default: 'failed' } }, anatomy: { root: { kind: 'container' }, failed: { kind: 'instance', parent: 'root', component: 'Foreign', order: 0 } }, variants: [{ when: { status: 'info' }, add: { info: { kind: 'instance', parent: 'root', component: 'Info', order: 0 } } }] };
  const note = { component: 'Note', props: {}, anatomy: { root: { kind: 'container' }, st: { kind: 'instance', parent: 'root', component: 'Status', with: { Status: 'Info' } }, 'st/info': { kind: 'instance', parent: 'st', component: 'Info', order: 0 }, 'st/info/v': { kind: 'graphic', parent: 'st/info' } }, variants: [] };
  ok('…one the held component draws at a variant of its own stays closed', !foreignOpened(note, { Status: status, Note: note }).size, JSON.stringify([...foreignOpened(note, { Status: status, Note: note })]));
  // (2026-11-27: one listed inside a held instance, added by a variant that detaches that instance, is this component's
  // own there: opened as one of its own is, a read-only field's open chevron in its detached menu)
  const menu = { ...host, props: { open: { type: 'boolean', default: false } }, anatomy: { root: b.root, cell: b.cell }, variants: [{ when: { open: true }, set: { 'cell.kind': 'container', 'cell.component': null }, add: { 'cell/slot': b['cell/slot'], 'cell/slot/glyph': b['cell/slot/glyph'] } }] };
  const mo = openForeign(menu, { ...hostLib, Host: menu });
  ok('…and one a variant adds in the held instance it detaches is opened there, as one of its own', [...foreignOpened(menu, { ...hostLib, Host: menu })].join() === 'cell/slot' && mo.variants[0].add['cell/slot'].kind === 'container' && mo.variants[0].add['cell/slot'].foreign === true, JSON.stringify(mo.variants[0].add['cell/slot']));
  // (review: and one in the base, where a variant detaches the held instance: opened in that variant, held elsewhere)
  const based = { ...host, props: { open: { type: 'boolean', default: false } }, anatomy: b, variants: [{ when: { open: true }, set: { 'cell.kind': 'container', 'cell.component': null } }] };
  const bo = openForeign(based, { ...hostLib, Host: based }), bs = bo.variants[0].set || {};
  ok('…and one in the base is opened in the variant that detaches its held instance, kept elsewhere', bo.anatomy['cell/slot'].kind === 'instance' && bs['cell/slot.kind'] === 'container' && bs['cell/slot.foreign'] === true, JSON.stringify(bs)); }
// 2026-12-11: a field's value and its suffix, two string props both Label: the reading could tell which one a text's
// words are only by the design's sets (design-bound-text); the markup says it on the text (data-words-of), as a variant
// swaps another prop's words in, and says none where the words are the text's own
{ const field = { contract: 1, component: 'Field', props: { value: { type: 'string', default: 'Label', figma: 'Value', sets: ['value'] }, suffix: { type: 'string', default: 'Label', figma: 'Suffix', sets: ['suffix'] }, hint: { type: 'string', default: 'Label', figma: 'Hint', sets: ['note'] }, title: { type: 'string', default: 'Title', figma: 'Title', sets: ['head'] }, filled: { type: 'boolean', default: false, figma: 'Filled' } },
    anatomy: { root: { kind: 'container' }, value: { kind: 'text', parent: 'root', order: 0, content: '{value}' }, suffix: { kind: 'text', parent: 'root', order: 1, content: '{suffix}' }, own: { kind: 'text', parent: 'root', order: 2, content: 'Own words' }, head: { kind: 'text', parent: 'root', order: 4, content: '{title}' }, note: { kind: 'text', parent: 'root', order: 3, content: 'Pick one' } },
    variants: [{ when: { filled: true }, set: { 'note.content': '{hint}' } }] };
  const el = toElement(field, 'field', { naming: ELEMENT, library: {} });
  ok('a text whose words are a prop\'s that another prop shares says which prop (data-words-of), a variant\'s swap where it holds; a text of its own words, or of a prop no other shares, says none',
    /"data-part": "value", "data-words-of": "value"/.test(el) && /"data-part": "suffix", "data-words-of": "suffix"/.test(el) && /"data-part": "note", "data-words-of": filled \? "hint" : null/.test(el) && !/"data-part": "own", "data-words-of"/.test(el) && !/"data-part": "head", "data-words-of"/.test(el), el);
  // (a choice by variant PHP cannot write: said a gap)
  const kb = toSnippet(field, 'field', { naming: KIRBY, library: {} });
  ok('…in PHP a choice by variant is said a gap, the plain ones written',
    /Note's words are one of two props of the same words, and the markup cannot say which here/.test(kb) && /data-words-of="suffix"/.test(kb), kb); }
// 2026-12-15: two text props with no default stated (derive no longer guesses one) both draw no words: the words alone
// do not say which, so the markup says it, as for two props of the same words; a search field's value read as its
// placeholder, and a label's text taken from the design (design-bound-text), before
{ const field = { contract: 1, component: 'Field', props: { placeholder: { type: 'string', figma: 'Placeholder', sets: ['text'] }, value: { type: 'string', figma: 'Value', sets: ['text'] }, filled: { type: 'boolean', default: false, figma: 'Filled' } },
    anatomy: { root: { kind: 'container' }, text: { kind: 'text', parent: 'root', order: 0, content: '{placeholder}' } },
    variants: [{ when: { filled: true }, set: { 'text.content': '{value}' } }] };
  const el = toElement(field, 'field', { naming: ELEMENT, library: {} });
  ok('two text props with no default stated both draw no words: the text says which prop its words are (data-words-of), by variant',
    /"data-part": "text", "data-words-of": filled \? "value" : "placeholder"/.test(el), el); }
// 2026-12-11: a placed button's icon, swapped by the holder for Chevron--left, a layer the holder's design names
// Chevron--left where the button names its part Add (its name unsaid, its id spelling it): the markup said only the
// glyph, and the reading took the name from the design (design-name-inside-placed). The holder says its design's name
// on the part; a part named alike, or unnamed on both sides, says none
{ const btn = { contract: 1, component: 'Btn', props: { swapIcon: { type: 'instance', figma: 'Swap icon', swaps: ['content/add'] } },
    anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root', order: 0 }, 'content/add': { kind: 'instance', parent: 'content', order: 0, component: 'Add', swappedBy: 'swapIcon' }, spacer: { kind: 'container', parent: 'root', order: 1 } }, variants: [], folder: 'btn' };
  const tab = { contract: 1, component: 'Tab', props: {}, anatomy: { root: { kind: 'container' }, btn: { kind: 'instance', parent: 'root', order: 0, component: 'Btn', with: { 'Swap icon': 'Chevron--left' } },
    'btn/content': { kind: 'container', parent: 'btn', order: 0 }, 'btn/content/chevronLeft': { kind: 'instance', parent: 'btn/content', order: 0, component: 'Chevron--left', name: 'Chevron--left' }, 'btn/spacer': { kind: 'container', parent: 'btn', order: 1 } }, variants: [], folder: 'tab' };
  const el = toElement(tab, 'tab', { naming: ELEMENT, library: { Btn: btn, Tab: tab } });
  ok('a holder says its design\'s name on a placed part the design names otherwise (a swapped icon); a part named alike says none',
    /"add": \{[^}]*"data-figma-name": "Chevron--left"/.test(el) && !/"spacer": \{[^}]*data-figma-name/.test(el), el); }
ok('a glyph a variant changes is the one its condition draws', /"data-icon": \(tone === "error"\) \? "Icon\/alert" : "Icon\/info"/.test(toElement(alert, 'alert', { naming: ELEMENT, library: {} })));
{ const two = { ...alert, props: { tone: { type: 'enum', values: ['info', 'warning', 'error'], default: 'info', figma: 'Tone' } }, variants: [{ when: { tone: 'warning' }, set: { 'icon.component': 'Icon/warn' } }, ...alert.variants] };
  ok('two glyphs variants change nest bracketed (PHP 8 refuses an unbracketed nested choice)', /: \(\(tone === "warning"\) \? "Icon\/warn" : "Icon\/info"\)/.test(toElement(two, 'alert', { naming: ELEMENT, library: {} }))); }
{ const sw = { component: 'Switcher', props: {}, anatomy: { root: { kind: 'container' } }, variants: [], folder: 'switcher' };
  const org = { component: 'Org', props: {}, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switcher' }, 'sw/icon': { kind: 'instance', parent: 'sw', component: 'Icon/case' } }, variants: [], folder: 'org' };
  const sw2 = { ...sw, props: { st: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container' }, box: { kind: 'text', parent: 'root' }, 'box/t': { kind: 'container', parent: 'box' }, 'box/t/x': { kind: 'text', parent: 'box/t', content: 'a' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/dot' } }, variants: [{ when: { st: 'hover' }, set: { 'icon.component': 'Icon/case' } }] };
  const org2 = { ...org, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switcher' }, 'sw/box': { kind: 'container', parent: 'sw' }, 'sw/box/t': { kind: 'container', parent: 'sw/box' }, 'sw/box/t/x': { kind: 'text', parent: 'sw/box/t', content: 'b' }, 'sw/icon': { kind: 'instance', parent: 'sw', component: 'Icon/case' } } };
  const out2 = toElement(org2, 'org', { naming: ELEMENT, library: { Switcher: sw2, Org: org2 } });
  ok('an override under one already named is not named again; a glyph only a hover state changes there is passed in parts, no gap', /Box: drawn here/.test(out2) && !/X: drawn here/.test(out2) && !/Icon: drawn here/.test(out2) && /"icon": \{ attrs: \{ "data-icon": "Icon\/case" \} \}/.test(out2), out2);
  { const sw3 = { ...sw, props: { size: { type: 'enum', values: ['s', 'l'], default: 's', figma: 'Size' } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/dot' } }, variants: [{ when: { size: 'l' }, set: { 'icon.content': 'x' } }] };
    const org3 = { ...org, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switcher' }, 'sw/icon': { kind: 'instance', parent: 'sw', component: 'Icon/case' } } };
    ok('a variant that sets one field of a part passes that field only: another component there is still an override', unexposed(org3, 'sw/icon', (n) => (n === 'Switcher' ? sw3 : null)) === 'part');
    // in the component's own slot, its sample is drawn: a placed component there is held to its props as anywhere
    const inSlot = { ...org, anatomy: { root: { kind: 'container' }, body: { kind: 'slot', parent: 'root' }, 'body/sw': { kind: 'instance', parent: 'body', component: 'Switcher' }, 'body/sw/icon': { kind: 'instance', parent: 'body/sw', component: 'Icon/case' } } };
    ok('an override inside a placed component in the slot\'s own sample is one the markup cannot pass', unexposed(inSlot, 'body/sw/icon', (n) => (n === 'Switcher' ? sw : null)) === 'part'); }
  // a part the placed component draws only at one of its variants (a toggle item draws its small switch at Size
  // Small, untoggled): the variant passes the part, but a prop of it no variant gives (the toggle's switch Toggled) is an
  // override all the same; one a variant gives is passed
  { const item = { component: 'Item', props: { size: { type: 'enum', values: ['default', 'small'], default: 'default', figmaValues: ['Default', 'Small'], figma: 'Size' } }, anatomy: { root: { kind: 'container' } },
      variants: [{ when: { size: 'small' }, add: { sw: { kind: 'instance', parent: 'root', component: 'Switch', with: { Toggled: 'False' } } } }] };
    const tog = (w) => ({ component: 'Toggle', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', with: { Size: 'Small' } }, 'item/sw': { kind: 'instance', parent: 'item', component: 'Switch', with: w } }, variants: [] });
    ok('a prop no variant of the placed component gives a part it draws only at a variant is an override; one it gives is passed',
      unexposed(tog({ Toggled: 'True' }), 'item/sw', (n) => (n === 'Item' ? item : null)) === 'field' && unexposed(tog({ Toggled: 'False' }), 'item/sw', (n) => (n === 'Item' ? item : null)) === false);
    // (and another component there, which no variant adds, is the part itself overridden)
    const other = tog({ Toggled: 'False' }); other.anatomy['item/sw'].component = 'Checkbox';
    ok('another component where the placed one adds its own only at a variant is a part no prop passes', unexposed(other, 'item/sw', (n) => (n === 'Item' ? item : null)) === 'part'); }
  // 2026-11-26: a nested instance the placed component exposes (Figma's exposed instances) hands its props to the caller,
  // so an override of them is the toolkit's to forward ('exposed'), never the library's; its insides stay overrides
  { const main = (exposed) => ({ component: 'Item', props: {}, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switch', with: { Toggled: 'False' }, ...(exposed && { exposed: true }) }, 'sw/knob': { kind: 'graphic', parent: 'sw', fill: ['a'] } }, variants: [] });
    const at = (w, fill) => ({ component: 'Toggle', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item' }, 'item/sw': { kind: 'instance', parent: 'item', component: 'Switch', with: w }, 'item/sw/knob': { kind: 'graphic', parent: 'item/sw', fill: [fill] } }, variants: [] });
    const of = (m) => (n) => (n === 'Item' ? m : null);
    ok('an exposed nested instance\'s prop overridden is one to forward; the same on an unexposed one is the library\'s',
      unexposed(at({ Toggled: 'True' }, 'a'), 'item/sw', of(main(true))) === 'exposed-field' && unexposed(at({ Toggled: 'True' }, 'a'), 'item/sw', of(main(false))) === 'field');
    ok('…another component swapped into an exposed instance is one to forward too',
      (() => { const c = at({ Toggled: 'False' }, 'a'); c.anatomy['item/sw'].component = 'Checkbox'; return unexposed(c, 'item/sw', of(main(true))) === 'exposed-part'; })()); }
  // (exposure read where a variant adds the instance, at the props it is placed with; review of 2026-11-26)
  { const item = (exposed) => ({ component: 'Item', props: { size: { type: 'enum', values: ['default', 'small'], default: 'default', figmaValues: ['Default', 'Small'], figma: 'Size' } }, anatomy: { root: { kind: 'container' } },
      variants: [{ when: { size: 'small' }, add: { sw: { kind: 'instance', parent: 'root', component: 'Switch', with: { Toggled: 'False' }, ...(exposed && { exposed: true }) } } }] });
    const tog = { component: 'Toggle', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', with: { Size: 'Small' } }, 'item/sw': { kind: 'instance', parent: 'item', component: 'Switch', with: { Toggled: 'True' } } }, variants: [] };
    ok('an instance a variant adds exposed is one to forward; added unexposed, the library\'s', unexposed(tog, 'item/sw', (n) => (n === 'Item' ? item(true) : null)) === 'exposed-field' && unexposed(tog, 'item/sw', (n) => (n === 'Item' ? item(false) : null)) === 'field'); }
  // 2026-12-18: a drawing a prop of the placed component swaps in, its layer named after it (Figma names a swapped
  // instance's layer by its component): it and its insides are the swapped-in one's own, passed by the swap, so its
  // rows are compared; one no prop swaps in stays the override no markup passes
  { const dot = { component: 'Dot', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, glyph: { kind: 'graphic', parent: 'root', width: 16, height: 16 } }, variants: [] };
    const chev = { ...dot, component: 'Chev' };
    const ico = (swaps) => ({ component: 'Icon', props: { icon: { type: 'instance', figma: '<icon>', swaps } }, anatomy: { root: { kind: 'container' }, slot: { kind: 'instance', parent: 'root', component: 'Dot' } }, variants: [] });
    const btn = { component: 'Btn', props: {}, variants: [], anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon', with: { '<icon>': 'Chev' } }, 'i/chev': { kind: 'instance', parent: 'i', component: 'Chev' }, 'i/chev/glyph': { kind: 'graphic', parent: 'i/chev', width: 16, height: 16 } } };
    const of = (swaps) => (n) => ({ Icon: ico(swaps), Dot: dot, Chev: chev })[n] || null;
    const kept = { ...btn, anatomy: { ...btn.anatomy, 'i/chev': { ...btn.anatomy['i/chev'], name: 'Slot' } } };
    ok('a drawing a prop swaps in and its insides are the swap\'s to pass; its layer renamed, a name no prop passes; with no prop swapping it, an override',
      unexposed(kept, 'i/chev', of(['slot'])) === false && unexposed(btn, 'i/chev', of(['slot'])) === 'field' && unexposed(btn, 'i/chev/glyph', of(['slot'])) === false && unexposed(btn, 'i/chev', of([])) === 'part');
    // (one instance deeper: the drawing swapped in by a prop of an instance the placed component nests, held there)
    const wrap = { component: 'Wrap', props: {}, variants: [], anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon', exposed: true } } };
    const deep = { component: 'Split', props: {}, variants: [], anatomy: { root: { kind: 'container' }, w: { kind: 'instance', parent: 'root', component: 'Wrap' }, 'w/i': { kind: 'instance', parent: 'w', component: 'Icon', with: { '<icon>': 'Chev' } }, 'w/i/slot': { kind: 'instance', parent: 'w/i', component: 'Chev' }, 'w/i/slot/glyph': { kind: 'graphic', parent: 'w/i/slot', width: 16, height: 16 } } };
    const of2 = (swaps) => (n) => ({ Wrap: wrap, Icon: ico(swaps), Dot: dot, Chev: chev })[n] || null;
    ok('…and one swapped in by a prop of an instance nested in the placed one, held there the same way',
      unexposed(deep, 'w/i/slot', of2(['slot'])) === false && unexposed(deep, 'w/i/slot/glyph', of2(['slot'])) === false && unexposed(deep, 'w/i/slot', of2([])) === 'part');
    // (review of 2026-12-18: inside a nested instance not exposed, its swap overridden, it stays the override; a swap
    // named by a path is matched by it; a component of more than boxes and graphics swapped in is held as before)
    const shut = (n) => ({ Wrap: { ...wrap, anatomy: { ...wrap.anatomy, i: { ...wrap.anatomy.i, exposed: false } } }, Icon: ico(['slot']), Dot: dot, Chev: chev })[n] || null;
    const icoDeep = { component: 'Icon', props: { icon: { type: 'instance', figma: '<icon>', swaps: ['row/slot'] } }, anatomy: { root: { kind: 'container' }, row: { kind: 'container', parent: 'root' }, 'row/slot': { kind: 'instance', parent: 'row', component: 'Dot' } }, variants: [] };
    const btnDeep = { ...btn, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon', with: { '<icon>': 'Chev' } }, 'i/row': { kind: 'container', parent: 'i' }, 'i/row/slot': { kind: 'instance', parent: 'i/row', component: 'Chev' }, 'i/row/slot/glyph': { kind: 'graphic', parent: 'i/row/slot', width: 16, height: 16 } } };
    const txt = { ...chev, anatomy: { ...chev.anatomy, label: { kind: 'text', parent: 'root', content: 'a' } } };
    ok('…not through a nested instance its holder overrides unexposed; by a swap named by its path; never for a component that is not a drawing',
      unexposed(deep, 'w/i/slot/glyph', shut) === 'part'
      && unexposed(btnDeep, 'i/row/slot/glyph', (n) => ({ Icon: icoDeep, Dot: dot, Chev: chev })[n] || null) === false
      && unexposed(btn, 'i/chev/glyph', (n) => ({ Icon: ico(['slot']), Dot: dot, Chev: txt })[n] || null) === 'part'); }
  // (and the markup's gaps name a component swapped into an exposed instance once, as one to forward, its insides not again)
  { const item = { component: 'Item', folder: 'item', props: {}, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switch', exposed: true } }, variants: [] };
    const tog = { component: 'Toggle', folder: 'toggle', props: {}, variants: [], anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item' }, 'item/sw': { kind: 'instance', parent: 'item', component: 'Checkbox' }, 'item/sw/box': { kind: 'container', parent: 'item/sw', width: 16 } } };
    const out = toReact(tog, 'toggle', { naming: CLASS, library: { Item: item, Toggle: tog } });
    ok('a component swapped into an exposed instance is named once as one to forward, its insides not named again', (out.match(/which exposes it in Figma: forward its props/g) || []).length === 1 && !/Box: /.test(out) && !/has no prop for it/.test(out), out.split('\n').filter((l) => /forward|no prop/.test(l))); }
  { const date = { component: 'Date', folder: 'date', props: { value: { type: 'string', default: 'Value', figma: 'Value', sets: ['label'] }, hasValue: { type: 'boolean', default: false, figma: 'Has value' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Select a date' } }, variants: [{ when: { hasValue: true }, set: { 'label.content': '{value}' } }] };
    const out = toElement(date, 'date', { naming: ELEMENT, library: { Date: date } });
    ok('a text that holds a literal until a variant swaps a prop in draws the literal there, never the prop on both sides', /hasValue \? value : "Select a date"/.test(out) && !/hasValue \? value : value/.test(out)); }
  { const f = { component: 'F', folder: 'f', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } }, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: 'Select' } }, variants: [{ when: { state: 'focus' }, set: { 't.content': 'Search' } }] };
    // (ruled 2026-11-28: built where CSS can show them, a span of words per state; a gap only where it cannot)
    const fo = toElement(f, 'f', { naming: ELEMENT, library: { F: f } });
    ok('words a pointer state draws are a span of their own beside the rest\'s, hidden in the markup, shown by the sheet at that state, and no gap',
      /h\("span", \{ "data-words": "rest" \},\s*"Select"\)/.test(fo) && /h\("span", \{ "data-words": "focus", hidden: true \},\s*"Search"\)/.test(fo) && !/words change at a pointer state/.test(fo), fo);
    ok('…and words that change at a focus or a hover are said to change the accessible name there; at a press, not',
      /T's words change at focus, and its accessible name with them/.test(fo) && !/accessible name/.test(toElement({ ...f, props: { state: { ...f.props.state, values: ['rest', 'press'], pointer: ['press'] } }, variants: [{ when: { state: 'press' }, set: { 't.content': 'Search' } }] }, 'f', { naming: ELEMENT, library: { F: f } })));
    ok('…the hidden span is a bare attribute in JSX', /<span data-words="focus" hidden>/.test(toReact(f, 'f', { naming: CLASS, library: { F: f } })));
    // (a prop a pointer state alone swaps in, at one size, keeps the text's own words in the rest's span: 2026-12-19, a
    // label whose prop drives it only at a fluid size's focus drew the prop at every combination)
    const g = { ...f, props: { ...f.props, size: { type: 'enum', values: ['m', 'fluid'], default: 'm', figma: 'Size' }, label: { type: 'string', default: 'Select', figma: 'Label', sets: ['t'] } }, variants: [{ when: { size: 'fluid', state: 'focus' }, set: { 't.content': '{label}' } }] };
    const go = toElement(g, 'f', { naming: ELEMENT, library: { F: g } });
    ok('…a prop only a pointer state swaps in draws in that state\'s span alone: the rest\'s keeps the text\'s own words',
      /h\("span", \{ "data-words": "rest" \},\s*"Select"\)/.test(go) && /h\("span", \{ "data-words": "focus", hidden: true \},\s*\(size === "fluid"\) \? label : "Select"\)/.test(go), go);
    const css = toCss(f, 'f', { naming: ELEMENT });
    ok('…the sheet shows the rest\'s words and hides the state\'s, and the other way round under the state\'s pseudo-class',
      /> \[data-part="t"\] > \[data-words="focus"\] \{\s*display: none;/.test(css) && /:focus-visible[^{]*> \[data-part="t"\] > \[data-words="rest"\] \{\s*display: none;/.test(css), css);
    const np = { ...f, props: { state: { ...f.props.state, values: ['rest', 'held'], pointer: ['held'] } }, variants: [{ when: { state: 'held' }, set: { 't.content': 'Search' } }] };
    ok('…and words a pointer state with no pseudo-class draws are named as a gap, never dropped without a word', /words change at a pointer state/.test(toElement(np, 'f', { naming: ELEMENT, library: { F: np } })));
    const m = { ...f, variants: [{ when: { state: 'focus' }, set: { 'root.modes': { theme: 'a' } } }] };
    ok('variable modes a pointer state sets are named as a gap, never dropped without a word', /variable modes change at a pointer state/.test(toElement(m, 'f', { naming: ELEMENT, library: { F: m } })) && !/variable modes change/.test(toElement(f, 'f', { naming: ELEMENT, library: { F: f } }))); }
  // (2026-12-22: a pointer state's change no prop's type offers was simplified away with its branch: a name, a component
  // swapped in, a detach, an icon's props, each said; one the rest of its props give already is none)
  { const props = { state: { type: 'enum', values: ['rest', 'hover', 'focus'], default: 'rest', role: 'interaction', pointer: ['hover', 'focus'], figma: 'State' }, open: { type: 'boolean', default: false, axis: true, figma: 'Open' } };
    const dot = (component, key) => ({ component, folder: component.toLowerCase(), figma: { key }, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] });
    const row = (variants) => ({ component: 'Row', folder: 'row', props, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', name: 'Box' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', key: 'k1' }, mark: { kind: 'instance', parent: 'root', component: 'Glyph', key: 'g1', with: { Size: '16' } } }, variants });
    const gapsOf = (variants) => { const r = row(variants), out = toElement(r, 'row', { naming: ELEMENT, library: { Row: r, Dot: dot('Dot', 'k1'), Ring: dot('Ring', 'k2') } }); return (out.match(/frontend-build: [^*\n]* at a pointer state (?:is another|are others) \([^\n]*/g) || []).map((x) => x.replace('frontend-build: ', '').replace(/: frontend-build's to add, or the design's to drop.*/, '')).sort(); };
    const got = gapsOf([{ when: { state: 'hover' }, set: { 'box.name': 'Box (hover)', 'dot.component': 'Ring', 'dot.key': 'k2', 'mark.with': { Size: '20' } } }, { when: { state: 'focus' }, set: { 'dot.kind': 'container' } }]);
    ok('a name, a component, a detach and an icon\'s props a pointer state alone changes are each named as a gap, never dropped without a word',
      JSON.stringify(got) === JSON.stringify(["Box's name at a pointer state is another (Box (hover))", "Dot's component at a pointer state is another (Ring)", "Dot's kind of layer at a pointer state is another (container)", "Mark's props at a pointer state are others (Size 20)"]), got);
    const same = gapsOf([{ when: { open: true }, set: { 'box.name': 'Box (open)' } }, { when: { state: 'hover', open: true }, set: { 'box.name': 'Box (open)' } }]);
    ok('…one that restates what the rest of its props give is no gap', !same.length, same); }
  // (a placed component's part whose modes the design takes away: no attribute takes a mode off, so said)
  { const chip = { component: 'Chip', folder: 'chip', props: {}, anatomy: { root: { kind: 'container' }, a: { kind: 'container', parent: 'root', name: 'a', modes: { ink: 'x' } } }, variants: [] };
    const row = { component: 'Row', folder: 'row', props: { p: { type: 'boolean', default: false, figma: 'P', axis: true } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Chip' }, 'i/a': { kind: 'container', parent: 'i', name: 'a', modes: { ink: 'x' } } }, variants: [{ when: { p: true }, set: { 'i/a.modes': null } }] };
    const at = (r) => toElement(r, 'row', { naming: ELEMENT, library: { Chip: chip, Row: r } });
    ok('a placed component\'s part whose modes the design takes away is named as a gap; one it keeps them on, not', /takes away the variable modes Chip's part has there/.test(at(row)) && !/takes away the variable modes/.test(at({ ...row, variants: [] }))); }
  // (2026-12-19: a list placed only at a pointer state's value (open at focus), drawn by the markup whenever open: the
  // props the design gives the items inside it, which no prop of the list reaches, drawn as the design sets them there)
  { const item = { component: 'Item', folder: 'item', props: { tone: { type: 'enum', values: ['one', 'many'], default: 'one', figmaValues: ['One', 'Many'], figma: 'Tone' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const list = { component: 'List', folder: 'list', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', with: { Tone: 'One' } } }, variants: [] };
    const box = { component: 'Box', folder: 'box', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', figmaValues: ['Rest', 'Focus'], role: 'interaction', pointer: ['focus'], figma: 'State' }, open: { type: 'boolean', default: false, figma: 'Open' } },
      anatomy: { root: { kind: 'container' } }, variants: [{ when: { state: 'focus', open: true }, add: { list: { kind: 'instance', parent: 'root', component: 'List' }, 'list/item': { kind: 'instance', parent: 'list', component: 'Item', with: { Tone: 'Many' } } } }] };
    const el = toElement(box, 'box', { naming: ELEMENT, library: { Box: box, List: list, Item: item } });
    ok('a placed instance the design places only at a pointer state draws the props it gives that one\'s insides there', /placed\(parts\["list"\], renderList[^\n]*"item": \{ props: \{ tone: "many" \} \}/.test(el), el);
    // (review: a copy per pointer state (pointerWithOf) of one the design places at rest and takes away while open,
    // focus putting it back with its own insides: the hover copy and the rest's, never held at focus, never draw focus's)
    const three = { type: 'enum', values: ['one', 'few', 'many'], default: 'one', figmaValues: ['One', 'Few', 'Many'], figma: 'Tone' };
    const copied = { component: 'Box', folder: 'box', props: { state: { ...box.props.state, values: ['rest', 'hover', 'focus'], figmaValues: ['Rest', 'Hover', 'Focus'], pointer: ['hover', 'focus'] }, open: { ...box.props.open, axis: true } },
      anatomy: { root: { kind: 'container' }, list: { kind: 'instance', parent: 'root', component: 'List' }, 'list/item': { kind: 'instance', parent: 'list', component: 'Item', with: { Tone: 'One' } } },
      variants: [{ when: { state: 'hover' }, set: { 'list/item.with': { Tone: 'Few' } } }, { when: { open: true }, remove: ['list', 'list/item'] }, { when: { state: 'focus', open: true }, add: { list: { kind: 'instance', parent: 'root', component: 'List' }, 'list/item': { kind: 'instance', parent: 'list', component: 'Item', with: { Tone: 'Many' } } } }] };
    const cel = toElement(copied, 'box', { naming: ELEMENT, library: { Box: copied, List: list, Item: { ...item, props: { tone: three } } } }), copyLine = (s) => (cel.match(new RegExp(`[^\\n]*"data-pointer": "${s}"[^\\n]*`)) || [''])[0];
    ok('…and a copy for another pointer state, or the rest\'s, where the design places it at neither, never draws the insides the focus gives it',
      /tone: "many"/.test(copyLine('focus')) && /tone: "few"/.test(copyLine('hover')) && !/tone: "many"/.test(copyLine('hover')) && !/tone: "many"/.test(copyLine('rest')), cel); }
  { const link = { component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' }, on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const holder = (variants, w) => ({ component: 'Card', folder: 'card', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container' }, link: { kind: 'instance', parent: 'root', component: 'Link', with: w } }, variants });
    const out = (h) => toElement(h, 'card', { naming: ELEMENT, library: { Card: h, Link: link } });
    // (2026-11-28: one at its own pointer state where this one is at rest is drawn so by this one's sheet, to-code's
    // drawnAsOf; one at a pointer state with no pseudo-class stays a gap)
    const held = { ...link, props: { ...link.props, state: { ...link.props.state, values: ['rest', 'hover', 'held'], figmaValues: ['Rest', 'Hover', 'Held'], pointer: ['hover', 'held'] } } };
    const heldOut = toElement(holder([], { State: 'Held' }), 'card', { naming: ELEMENT, library: { Card: holder([], { State: 'Held' }), Link: held } });
    ok('a placed instance drawn at its own pointer state where this one is at rest is drawn by the sheet, no gap; one with no pseudo-class for it is named as a gap; one at rest is not, nor one at its own pointer state at this one\'s (the browser\'s: hovering this one lands inside it)',
      !/given props only a pointer state/.test(out(holder([], { State: 'Hover' }))) && /Link is given props only a pointer state draws/.test(heldOut)
      && !/given props only a pointer state/.test(out(holder([], { State: 'Rest', On: 'True' })))
      && !/given props only a pointer state/.test(out(holder([{ when: { state: 'hover' }, set: { 'link.with': { State: 'Hover' } } }], { State: 'Rest' }))));
    // (third review of 2026-11-28: named by the placed component's own settings: Held at :hover in Link's, which this
    // one's lack, is drawn by this one's sheet, no gap)
    const { HOUSE } = await import('./to-code.mjs');
    const heldOwn = (f) => (f === 'link' ? { ...HOUSE, pseudoClasses: { ...(HOUSE.pseudoClasses || {}), held: ':hover' } } : HOUSE);
    const heldLib = { Card: holder([], { State: 'Held' }), Link: held };
    ok('…named by the placed component\'s own settings: a value only its own name is drawn by this one\'s sheet, no gap',
      !/given props only a pointer state/.test(toElement(heldLib.Card, 'card', { naming: ELEMENT, library: heldLib, settingsOf: heldOwn })) && /given props only a pointer state/.test(toElement(heldLib.Card, 'card', { naming: ELEMENT, library: heldLib })));
    // (last review of 2026-11-28: and in the files the command writes, each framework's: filesFor and the snippet too)
    const fw = (framework, naming, settingsOf) => Object.values(filesFor(heldLib.Card, 'card', { framework, naming, library: heldLib, settingsOf, storybook: {} })).join('\n');
    ok('…and in every framework\'s files the command writes, the snippet\'s too',
      [['web-components', ELEMENT], ['react', { kind: 'class', prefix: 'ds-' }], ['kirby', ELEMENT]].every(([f, nm]) => !/given props only a pointer state/.test(fw(f, nm, heldOwn)) && /given props only a pointer state/.test(fw(f, nm))));
    // (2026-11-28: a prop another of this one's props gives it, held to the same combination at rest, is that prop's
    // attribute: a pointer state's variant restating it is no gap)
    const tight = { ...holder([{ when: { dense: true }, set: { 'link.with': { State: 'Rest', On: 'True' } } }, { when: { state: 'hover', dense: true }, set: { 'link.with': { State: 'Hover', On: 'True' } } }], { State: 'Rest', On: 'False' }) };
    tight.props = { ...tight.props, dense: { type: 'boolean', default: false, axis: true, figma: 'Dense' } };
    ok('a prop another of this one\'s props gives a placed instance, restated by a pointer state\'s variant, is no gap', !/given props only a pointer state/.test(out(tight)), out(tight).match(/frontend-build:[^*]*/g));
    // props this one's pointer state gives it: a copy per such state beside the rest's, each with its state's props, the
    // sheet showing the one its state draws (to-code's pointerWithOf)
    const byHover = holder([{ when: { state: 'hover' }, set: { 'link.with': { On: 'True' } } }], { On: 'False' }), o = out(byHover), css = toCss(byHover, 'card', { naming: ELEMENT, library: { Card: byHover, Link: link } });
    ok('props only this one\'s pointer state gives a placed instance are a copy of it for that state, shown by the sheet there and the rest\'s hidden; no gap',
      /renderLink, \{ on: false \}, \{[^}]*"data-pointer": "rest" \}/.test(o) && /renderLink, \{ on: true \}, \{[^}]*"data-pointer": "hover" \}/.test(o) && !/given props only a pointer state/.test(o)
      && /ds-card > \[data-part="link"\]\[data-pointer="hover"\] \{\s*display: none;/.test(css) && /ds-card:where\(:hover\) > \[data-part="link"\]\[data-pointer="rest"\] \{\s*display: none;/.test(css)
      && /ds-card:where\(:hover\) > \[data-part="link"\]\[data-pointer="hover"\] \{\s*display: inline-block;/.test(css), o + css);
    // (2026-12-19: the name that pointer state gives the copy is said on that copy, never tested by a state the markup's
    // attribute never holds: a status icon an inline message re-adds at hover under another name read back unnamed)
    { const named = { ...holder([{ when: { state: 'hover' }, set: { 'link.with': { On: 'True' }, 'link.name': 'Link (hover)' } }], { On: 'False' }) };
      named.anatomy = { ...named.anatomy, link: { ...named.anatomy.link, name: 'Link (rest)' } };
      const no = out(named), line = (s) => (no.match(new RegExp(`[^\\n]*"data-pointer": "${s}"[^\\n]*`)) || [''])[0];
      ok('…and the name that state gives it is said on its copy, the rest\'s on the rest\'s, never by a test of a pointer state',
        /"data-figma-name": "Link \(hover\)"/.test(line('hover')) && /"data-figma-name": "Link \(rest\)"/.test(line('rest')) && !/state === "hover"/.test(no), no); }
    // (review of 2026-12-20: the copy's names are stacked as the design stacks them, before its state key leaves a
    // `when`: two two-key combinations, the hover one last, give the hover name at both, never the other)
    { const two = holder([{ when: { size: 'sm', tone: 'x' }, combination: true, set: { 'link.name': 'B' } }, { when: { state: 'hover', size: 'sm' }, combination: true, set: { 'link.with': { On: 'True' }, 'link.name': 'A' } }], { On: 'False' });
      two.props = { ...two.props, size: { type: 'enum', values: ['sm', 'md'], default: 'md', axis: true, figma: 'Size' }, tone: { type: 'enum', values: ['x', 'y'], default: 'y', axis: true, figma: 'Tone' } };
      const hv = (out(two).match(/[^\n]*"data-pointer": "hover"[^\n]*/) || [''])[0];
      ok('…and that copy\'s names are stacked as the design stacks them: the later combination wins where both hold', /"data-figma-name": \(size === "sm"\) \? "A"/.test(hv), hv); }
    // (S2 F28, 2026-12-11: that card placed in another, at the card's own pointer state there (a date picker's select at
    // focus, its caret a copy per focus): read inside the instance as the copy the card's sheet shows, by the state the
    // instance is at, which the reader forces on it; never the first copy, the rest's, hidden there)
    const outer = { component: 'Outer', folder: 'outer', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container' }, card: { kind: 'instance', parent: 'root', component: 'Card', with: { State: 'Rest' } }, 'card/link': { kind: 'instance', parent: 'card', component: 'Link', with: { On: 'False' } } }, variants: [{ when: { state: 'hover' }, set: { 'card.with': { State: 'Hover' } } }] };
    const card = { ...byHover, props: { state: { ...byHover.props.state, figmaValues: ['Rest', 'Hover'] } } };
    const nested = toParity(outer, 'outer', { naming: ELEMENT, library: { Outer: outer, Card: card, Link: link }, framework: 'web-components' }).byId['card/link'];
    ok('a part a placed component draws a copy of per its own pointer state is read inside an instance of it as the copy that state shows',
      nested === 'ds-outer > [data-part="card"]:not(:hover) > [data-part="link"][data-pointer="rest"], ds-outer > [data-part="card"]:hover > [data-part="link"][data-pointer="hover"]', nested);
    // (…and where what it copies is another library's instance, which the card's own mapping reads drawn open: the card read so)
    const foreign = { ...card, anatomy: { ...card.anatomy, 'link/glyph': { kind: 'graphic', parent: 'link' } } }, fo = { ...outer, anatomy: { ...outer.anatomy, 'card/link/glyph': { kind: 'graphic', parent: 'card/link' } } };
    const viaOpen = toParity(fo, 'outer', { naming: ELEMENT, library: { Outer: fo, Card: foreign }, framework: 'web-components' }).byId['card/link'];
    ok('…another library\'s instance it copies too, as its own mapping opens it', viaOpen === nested, viaOpen);
    // (review: the instance inside one this component copies itself keeps its own copy's reading, never half rewritten)
    const copied = { ...outer, variants: [{ when: { state: 'hover' }, set: { 'card.with': { State: 'Hover' }, 'card/link.with': { On: 'True' } } }] };
    const both = toParity(copied, 'outer', { naming: ELEMENT, library: { Outer: copied, Card: { ...card, props: { state: { ...card.props.state, figmaValues: undefined } } }, Link: link }, framework: 'web-components' }).byId['card/link'];
    ok('…and one inside an instance this component copies per state of its own keeps that copy\'s reading whole',
      both === 'ds-outer:not(:hover) > [data-part="card"][data-pointer="rest"] > [data-part="link"], ds-outer:hover > [data-part="card"][data-pointer="hover"] > [data-part="link"]', both); }
  { const item = { component: 'Item', folder: 'item', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'A' } }, variants: [] };
    const menu = { component: 'Menu', folder: 'menu', props: {}, anatomy: { root: { kind: 'container' }, items: { kind: 'slot', parent: 'root' } }, variants: [] };
    const bar = { component: 'Bar', folder: 'bar', props: {}, variants: [], anatomy: { root: { kind: 'container' }, menu: { kind: 'instance', parent: 'root', component: 'Menu' }, 'menu/items': { kind: 'slot', parent: 'menu' }, 'menu/items/item': { kind: 'instance', parent: 'menu/items', component: 'Item' }, 'menu/items/item/badge': { kind: 'instance', parent: 'menu/items/item', component: 'Badge' } } };
    ok('in a slot this component fills, an override is named against the item placed there, not the menu', /Badge: drawn here inside Item, which has no prop for it/.test(toElement(bar, 'bar', { naming: ELEMENT, library: { Item: item, Menu: menu, Bar: bar } }))); }
  { const cb = { component: 'Check', folder: 'check', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Icon/check', with: { Size: '16' }, width: 12, height: 12 } }, variants: [] };
    const out = toElement(cb, 'check', { naming: ELEMENT, library: { Check: cb } });
    const even = toElement({ ...cb, anatomy: { ...cb.anatomy, mark: { ...cb.anatomy.mark, width: 16, height: 16 } } }, 'check', { naming: ELEMENT, library: { Check: cb } });
    const smaller = toElement({ ...cb, props: { small: { type: 'boolean', default: false, figma: 'Small' } }, anatomy: { ...cb.anatomy, mark: { ...cb.anatomy.mark, width: 16, height: 16 } }, variants: [{ when: { small: true }, set: { 'mark.width': 12, 'mark.height': 12 } }] }, 'check', { naming: ELEMENT, library: { Check: cb } });
    const swapped = toElement({ ...cb, props: { glyph: { type: 'instance', figma: 'Glyph', swaps: ['mark'] } } }, 'check', { naming: ELEMENT, library: { Check: cb } });
    // (2026-12-11, S2 NG-b, no-guess row 46: the glyph's own size was read from a prop named Size, a name taken for a
    // meaning; its props are said as given, data-with, and no size of a set is taken from a name)
    ok('a glyph drawn at another size than its own says no size taken from a prop\'s name: its props as given, its mark unread-library\'s, never an icon\'s',
      [out, even, smaller, swapped].every((x) => !/data-icon-size/.test(x) && !/aria-hidden/.test(x)) && /"data-with": "\{\\"Size\\":\\"16\\"\}"/.test(out)
      && unsaidOf(cb, { Check: cb }).map((u) => `${u.kind} ${u.at}`).join() === 'unread-library mark' && /Icon\/check, a component no library the project reads holds/.test(out), out); }
  // (a component the library does not hold, placed with props of its own: the mark says them (data-with), as each
  // combination gives them, so the reading reads them from the code; a search's base at Large and Expanded, 2026-12-10)
  { const host = { component: 'Find', folder: 'find', props: { size: { type: 'enum', values: ['large', 'medium'], default: 'large', figmaValues: ['Large', 'Medium'], figma: 'Size' } },
      anatomy: { root: { kind: 'container' }, base: { kind: 'instance', parent: 'root', component: '_Base', with: { Size: 'Large', Expanded: 'True' } } },
      variants: [{ when: { size: 'medium' }, set: { 'base.with': { Size: 'Medium', Expanded: 'True' } } }] };
    const out = toElement(host, 'find', { naming: ELEMENT, library: { Find: host } });
    const bare = toElement({ ...host, anatomy: { ...host.anatomy, base: { ...host.anatomy.base, with: undefined } }, variants: [] }, 'find', { naming: ELEMENT, library: { Find: host } });
    ok('a placed component the library does not hold says the props it is given on its mark (data-with), each combination its own; one given none says none',
      /"data-with": /.test(out) && out.includes('{\\"Size\\":\\"Large\\",\\"Expanded\\":\\"True\\"}') && out.includes('{\\"Size\\":\\"Medium\\",\\"Expanded\\":\\"True\\"}') && !/data-with/.test(bare), out); }
  // (and one a prop of this component swaps, where a variant hands the layer back from the prop and gives it props of its
  // own: said there, the reading reads them from the code (a flag's status icon per appearance, S2 F20); at the base the
  // glyph and its props are the caller's, said nowhere (a pagination's arrow in an icon button, land of 2026-12-11))
  { const host = { component: 'Note', folder: 'note', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['glyph'] }, tone: { type: 'enum', values: ['info', 'error'], default: 'info', figmaValues: ['Info', 'Error'], figma: 'Tone' } },
      anatomy: { root: { kind: 'container' }, glyph: { kind: 'instance', parent: 'root', component: '❖ Icon', with: { '<icon>': 'Image', size: 'medium' }, swappedBy: 'icon' } },
      variants: [{ when: { tone: 'error' }, set: { 'glyph.with': { '<icon>': 'Status error', size: 'medium' }, 'glyph.swappedBy': null } }] };
    const out = toElement(host, 'note', { naming: ELEMENT, library: { Note: host } });
    ok('a mark a prop swaps says the props the design gives it (data-with) only where a variant hands it back from the prop',
      /"data-with": /.test(out) && !out.includes('{\\"<icon>\\":\\"Image\\",\\"size\\":\\"medium\\"}') && out.includes('{\\"<icon>\\":\\"Status error\\",\\"size\\":\\"medium\\"}')
      && !/data-with/.test(toElement({ ...host, variants: [{ when: { tone: 'error' }, set: { 'glyph.with': { '<icon>': 'Status error', size: 'medium' } } }] }, 'note', { naming: ELEMENT, library: { Note: host } })), out); }
  { const el = toElement(org, 'org', { naming: ELEMENT, library: { Switcher: sw, Org: org } });
    ok('an override a placed component has no prop for is drawn through its parts by a web component, and named as a gap where React cannot pass it, never dropped without a word',
      /Icon: drawn here inside Sw, which has no prop for it/i.test(toReact(org, 'org', { naming: CLASS, library: { Switcher: sw, Org: org } })) && !/drawn here inside/.test(el) && /"": \{ add: \[\{ at: 0, node: h\("span", \{ "data-part": "icon", "data-icon": "Icon\/case"/.test(el), el); } }
/* ── parts: what a holder sets inside a placed component that no prop of it carries (renderX's third argument) ── */
{   globalThis.document = { createElement: tinyElement };
  const find = (root, f) => { if (f(root)) return root; for (const k of root.kids || []) if (typeof k !== 'string') { const x = find(k, f); if (x) return x; } return null; };
  const trail = { component: 'Trail', folder: 'trail', props: { tone: { type: 'enum', values: ['plain', 'loud'], figmaValues: ['Plain', 'Loud'], default: 'plain', figma: 'Tone' } }, anatomy: { root: { kind: 'container' }, mark: { kind: 'text', parent: 'root', content: 'T' } }, variants: [] };
  const badge = { component: 'Badge', folder: 'badge', props: { count: { type: 'string', default: '1', figma: 'Count', sets: ['n'] } }, anatomy: { root: { kind: 'container' }, n: { kind: 'text', parent: 'root', content: '{count}' } }, variants: [] };
  const item = { component: 'Item', folder: 'item', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', order: 0, content: 'A' }, trail: { kind: 'instance', parent: 'root', order: 1, component: 'Trail', with: { Tone: 'Plain' } } }, variants: [] };
  const row = (inside, props = {}, variants = []) => ({ component: 'Row', folder: 'row', props, variants, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', with: {} }, ...inside } });
  const lib = (r) => ({ Trail: trail, Badge: badge, Item: item, Row: r });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'parts-'));
  let k = 0;
  const run = async (r, args = {}) => {
    const L = lib(r), dir = path.join(tmp, String(k++));
    fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'dom.js'), DOM);
    for (const c of Object.values(L)) { fs.mkdirSync(path.join(dir, c.folder)); fs.writeFileSync(path.join(dir, c.folder, `${c.folder}.js`), toElement(c, c.folder, { naming: ELEMENT, library: L })); }
    const mod = await import(path.join(dir, 'row', 'row.js'));
    return mod.renderRow(args);
  };
  const words = row({ 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'B' }, 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Trail', with: { Tone: 'Loud' } } });
  const out = toElement(words, 'row', { naming: ELEMENT, library: lib(words) });
  ok('parts: every render function takes a third argument, what its holder sets inside it, by part name', /export function renderItem\(\{[^}]*\} = \{\}, host = \{\}, parts = \{\}\)/.test(toElement(item, 'item', { naming: ELEMENT, library: lib(words) })));
  ok('parts: words and props a placed component has no prop for are passed to its parts by name, never a gap', /renderItem, [^\n]*"label": \{ content: "B" \}/.test(out) && /"trail": \{ props: \{ tone: "loud" \} \}/.test(out) && !/drawn here inside/.test(out), out);
  { const d = await run(words), label = find(d, (x) => x.attrs['data-part'] === 'label'), t = find(d, (x) => x.tag === 'ds-trail');
    ok('parts: the placed component draws them on its own parts, nested ones through the part placed there', label.textContent === 'B' && t.attrs.tone === 'loud'); }
  const swap = row({ 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Badge', with: { Count: '7' } } });
  { const d = await run(swap), b = find(d, (x) => x.tag === 'ds-badge');
    ok('parts: another component swapped in where no prop swaps it is drawn in the part\'s place, given its own props', !!b && b.attrs['data-part'] === 'trail' && b.textContent === '7' && !find(d, (x) => x.tag === 'ds-trail')); }
  { const d = await run(row({ 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Icons/star', background: 'Fill/accent', radius: 4, modes: { tone: 'bold' } } })), x = find(d, (y) => y.attrs['data-part'] === 'trail');
    ok('parts: a component the library does not hold, in place of one it does, is marked where it goes as an icon is, with the look and modes it draws of its own',
      x && x.tag === 'span' && x.attrs['data-icon'] === 'Icons/star' && !find(d, (y) => y.tag === 'ds-trail') && /(^|; )color: var\(--fill-accent\)/.test(x.attrs.style || '') && !/background/.test(x.attrs.style || '') && /border-radius: 4px/.test(x.attrs.style || '') && Object.values(x.attrs).includes('bold'), JSON.stringify(x && x.attrs)); }
  { // (toolkit-standard §D 15: a line the design draws there with no weight recorded is in no sheet, so the markup says it)
    const lined = (x, sheet) => { const r = row(x), L = Object.values(lib(r)), gaps = [], unsaid = []; for (let i = 0; i < 2; i++) insideOf(r.anatomy, 'item', (n) => L.find((c) => c.component === n), { library: lib(r), gaps, unsaid, sheet }); const un = unsaid.filter((u) => u.kind === 'not-recorded'); return { gaps: gaps.filter((g) => !unsaid.some((u) => u.kind === 'unread-library' && u.why === g)), at: un.map((u) => `${u.at} ${u.kind}`) }; };
    const icon = lined({ 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Icons/star', border: { color: 'Fill/accent' } } });
    const part = lined({ 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'B', border: { color: 'Fill/accent' } } }, false);
    const whole = lined({ 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Icons/star', border: { color: 'Fill/accent', width: 1 } } });
    ok('parts: a swapped-in mark, or a placed part, whose line the contract does not record whole is said once in the file\'s gaps, one recorded whole never', icon.at.join() === 'item/trail.border not-recorded' && icon.gaps.length === 1 && part.at.length === 1 && part.at[0] === 'item/label.border not-recorded' && !whole.at.length, JSON.stringify([icon, part, whole])); }
  { const tone = (bg) => ({ 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Icons/star', background: bg } });
    const r = row(tone('Fill/accent'), { big: { type: 'boolean', default: false, figma: 'Big' } }, [{ when: { big: true }, set: { 'item/trail.background': 'Fill/danger' } }]);
    const at = async (args) => ((find(await run(r, args), (y) => y.attrs['data-part'] === 'trail') || {}).attrs || {}).style || '';
    const a = await at({}), b = await at({ big: true });
    ok('parts: a swapped-in mark whose look differs between combinations keeps each combination\'s own look', /fill-accent/.test(a) && /fill-danger/.test(b), `${a} | ${b}`); }
  { const marked = { ...item, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', order: 0, component: 'Icons/dot', name: 'Status dot' } } };
    const r = row({ 'item/mark': { kind: 'instance', parent: 'item', order: 0, component: 'Badge', with: { Count: '3' }, modes: { theme: 'dark' } } }), L = { ...lib(r), Item: marked };
    const dir = path.join(tmp, 'mark'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'dom.js'), DOM);
    for (const c of Object.values(L)) { fs.mkdirSync(path.join(dir, c.folder)); fs.writeFileSync(path.join(dir, c.folder, `${c.folder}.js`), toElement(c, c.folder, { naming: ELEMENT, library: L })); }
    const d = (await import(path.join(dir, 'row', 'row.js'))).renderRow(), b = find(d, (x) => x.tag === 'ds-badge');
    ok('parts: a component drawn in place of a part keeps that part\'s names (data-part, its Figma name), never the old mark\'s icon or aria-hidden, the design\'s own modes on it', !!b && b.attrs['data-part'] === 'mark' && b.attrs['data-figma-name'] === 'Status dot' && !('data-icon' in b.attrs) && !('aria-hidden' in b.attrs) && Object.values(b.attrs).includes('dark'), JSON.stringify(b && b.attrs)); }
  { const two = { ...item, anatomy: { ...item.anatomy, trail_2: { ...item.anatomy.trail, order: 2 } } };
    const r = row({ 'item/trail_2': { kind: 'instance', parent: 'item', order: 2, component: 'Trail', with: { Tone: 'Loud' } } }), L = { ...lib(r), Item: two };
    const dir = path.join(tmp, 'copies'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'dom.js'), DOM);
    for (const c of Object.values(L)) { fs.mkdirSync(path.join(dir, c.folder)); fs.writeFileSync(path.join(dir, c.folder, `${c.folder}.js`), toElement(c, c.folder, { naming: ELEMENT, library: L })); }
    const d = (await import(path.join(dir, 'row', 'row.js'))).renderRow(), tones = d.kids[0].kids.filter((x) => x.tag === 'ds-trail').map((x) => x.attrs.tone);
    ok('parts: a numbered copy, which shares its first\'s data-part, is set apart by its own name', tones.join() === 'plain,loud', tones.join()); }
  { const r = row({ item_2: { kind: 'instance', parent: 'root', order: 1, component: 'Item', with: {} }, 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'B' }, 'item_2/label': { kind: 'text', parent: 'item_2', order: 0, content: 'C', color: 'Red' } });
    const m = toParity(r, 'row', { naming: ELEMENT, library: lib(r), framework: 'web-components' }).layers, o = toElement(r, 'row', { naming: ELEMENT, library: lib(r) });
    ok('parts: inside placed copies, which share a hook no sheet rule can tell apart, each copy is read under its own count and its look passed inline',
      m['Item > Label'] === 'ds-row > [data-part="item"]:nth-child(1 of [data-part="item"]) > [data-part="label"]' && m['Item#2 > Label'] === 'ds-row > [data-part="item"]:nth-child(2 of [data-part="item"]) > [data-part="label"]'
      && /"label": \{ content: "C", attrs: \{ "style": "[^"]*color: var\(--red\)/.test(o) && toParity(r, 'row', { naming: CLASS, library: lib(r) }).layers['Item#2 > Label'].skip, JSON.stringify(m) + o); }
  { const filled = { ...item, anatomy: { ...item.anatomy, label: { ...item.anatomy.label, background: 'Fill/accent', radius: 4 } } };
    const r = row({ item_2: { kind: 'instance', parent: 'root', order: 1, component: 'Item', with: {} }, 'item_2/label': { kind: 'text', parent: 'item_2', order: 0, content: 'C' } });
    const o = toElement(r, 'row', { naming: ELEMENT, library: { ...lib(r), Item: filled } });
    ok('parts: a paint the placed part draws that the design takes away inside a copy is unset inline, never its radius', /"label": \{[^}]*"style": "[^"]*background[\w-]*: unset/.test(o) && !/radius[\w-]*: unset/.test(o), o); }
  const hid = row({ 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'A' } });
  { const d = await run(hid);
    ok('parts: a part the instance hides (kept whole, the part not drawn) is taken away', !find(d, (x) => x.tag === 'ds-trail') && find(d, (x) => x.attrs['data-part'] === 'label').textContent === 'A'); }
  { const shown = { ...item, props: { showTrail: { type: 'boolean', default: true, figma: 'Show trail', shows: ['trail'] } } };
    const r = row({ 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'A' } }), out = toElement(r, 'row', { naming: ELEMENT, library: { ...lib(r), Item: shown } });
    ok('parts: a part a prop of it shows, which the instance says is shown, is not taken away (a reading would take the prop off)', !/hidden: true/.test(out), out); }
  { const boxed = { component: 'Boxed', folder: 'boxed', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', gap: 4 } }, 'box/label': { kind: 'text', parent: 'box', order: 0, content: 'A' } }, variants: [] };
    const r = { component: 'Row', folder: 'row', props: {}, variants: [], anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Boxed', with: {} }, 'item/box': { kind: 'container', parent: 'item', order: 0, layout: { direction: 'row', gap: 4 } }, 'item/box/note': { kind: 'text', parent: 'item/box', order: 1, content: 'N', color: 'Text/strong' } } };
    const L = { Boxed: boxed, Row: r }, dir = path.join(tmp, 'added'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'dom.js'), DOM);
    for (const c of Object.values(L)) { fs.mkdirSync(path.join(dir, c.folder)); fs.writeFileSync(path.join(dir, c.folder, `${c.folder}.js`), toElement(c, c.folder, { naming: ELEMENT, library: L })); }
    const out = toElement(r, 'row', { naming: ELEMENT, library: L }), d = (await import(path.join(dir, 'row', 'row.js'))).renderRow(), box = find(d, (x) => x.attrs['data-part'] === 'box');
    const note = box && box.kids[1];
    ok('parts: a layer the placed component has no part for is drawn into the part it sits in, at its place, its look said on it', !!note && note.attrs['data-part'] === 'note' && note.textContent === 'N' && /color: var\(--text-strong\)/.test(note.attrs.style || '') && !/Note: drawn here/.test(out), out);
    const ls = toParity(r, 'row', { naming: ELEMENT, library: L, framework: 'web-components' }).layers;
    ok('parts: the mapping reads such a layer under the part it is added to, by the name it is drawn with', ls['Item > Box > Note'] === `${ls['Item > Box']} > [data-part="note"]` && typeof ls['Item > Box'] === 'string', JSON.stringify(ls)); }
  const byProp = row({ 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'B' } }, { big: { type: 'boolean', default: false, figma: 'Big' } }, [{ when: { big: true }, set: { 'item/label.content': 'C' } }]);
  { const a = find(await run(byProp), (x) => x.attrs['data-part'] === 'label').textContent, b = find(await run(byProp, { big: true }), (x) => x.attrs['data-part'] === 'label').textContent;
    ok('parts: what they carry follows this component\'s own props, as each variant draws it', a === 'B' && b === 'C', `${a} ${b}`); }
  { const both = row({ 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'B' } }, { big: { type: 'boolean', default: false, figma: 'Big' }, loud: { type: 'boolean', default: false, figma: 'Loud' } },
      [{ when: { big: true }, set: { 'item/label.content': 'C' } }, { when: { loud: true }, add: { 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Trail', with: { Tone: 'Loud' } } } }]);
    const d = await run(both, { big: true, loud: true }), l = find(d, (x) => x.attrs['data-part'] === 'label').textContent, t = find(d, (x) => x.tag === 'ds-trail').attrs.tone;
    ok('parts: where two variants hold together, the combination draws what each sets, never only the first one\'s', l === 'C' && t === 'loud', `${l} ${t}`); }
  // covers report 60fdac04: past 1024 combinations the first variant that held gave the part all it held
  { const values = [1, 2, 3, 4, 5], enums = (n) => Object.fromEntries('abcde'.slice(0, n).split('').map((p) => [p, { type: 'enum', values: values.map((v) => `${p}${v}`), default: `${p}2`, figma: p.toUpperCase() }]));
    const marked = { ...item, anatomy: { ...item.anatomy, extra: { kind: 'text', parent: 'root', order: 2, content: 'E' } } };
    const insides = { 'item/label': { kind: 'text', parent: 'item', order: 0, content: 'B' }, 'item/trail': { kind: 'instance', parent: 'item', order: 1, component: 'Trail', with: { Tone: 'Plain' } }, 'item/extra': { kind: 'text', parent: 'item', order: 2, content: 'F' } };
    // (a default's own variant, two that each set the same words, the later over the earlier, and a combination's over both)
    const variants = [{ when: { a: 'a1' }, set: { 'item/label.content': 'AAA' } }, { when: { b: 'b1' }, set: { 'item/extra.content': 'BBB' } }, { when: { a: 'a2' }, set: { 'item/label.content': 'default' } },
      { when: { b: 'b3' }, set: { 'item/label.content': 'later' } }, { when: { a: 'a1', b: 'b3' }, combination: true, set: { 'item/label.content': 'both' } }, { when: { b: 'b4' }, remove: ['item/extra'] }];
    // (the props no variant names left out of the small one: 25 combinations, written as a table, and 3125, merged)
    const said = async (n) => { const r = row(insides, enums(n), [...variants, ...'cde'.slice(0, n - 2).split('').filter(Boolean).map((p) => ({ when: { [p]: `${p}1` }, set: { 'root.radius': 4 } }))]), L = { ...lib(r), Item: marked }, dir = path.join(tmp, `cap-${n}`);
      fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'dom.js'), DOM);
      for (const c of Object.values(L)) { fs.mkdirSync(path.join(dir, c.folder)); fs.writeFileSync(path.join(dir, c.folder, `${c.folder}.js`), toElement(c, c.folder, { naming: ELEMENT, library: L })); }
      const { renderRow } = await import(path.join(dir, 'row', 'row.js'));
      return values.flatMap((x) => values.map((y) => { const d = renderRow({ a: `a${x}`, b: `b${y}` }), t = (p) => (find(d, (z) => z.attrs['data-part'] === p) || {}).textContent; return `a${x} b${y}: ${t('label')} ${t('extra')}`; })); };
    const few = await said(2), many = await said(5);
    ok('parts: past 1024 combinations each condition that holds adds its own, as under them: one variant\'s words with another\'s, the later over the earlier, a combination\'s over both, a part one takes away gone',
      many.includes('a1 b1: AAA BBB') && many.includes('a1 b3: both F') && many.includes('a3 b3: later F') && many.includes('a2 b2: default F') && many.includes('a3 b4: B undefined') && few.join() === many.join(), many.filter((x, i) => x !== few[i]).join(' | ') || many.join(' | ')); }
  { const d = (await import(path.join(tmp, '0', 'item', 'item.js'))).renderItem();
    ok('parts: a call without them draws the component as it always did', find(d, (x) => x.attrs['data-part'] === 'label').textContent === 'A' && find(d, (x) => x.tag === 'ds-trail').attrs.tone === 'plain'); }
  delete globalThis.document; fs.rmSync(tmp, { recursive: true, force: true });
}
const renamed = { component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', name: 'Icon' } }, variants: [], folder: 'tag' };
ok('a layer whose name its id does not give back carries the design\'s name (data-figma-name)', /"data-part": "mark", "data-figma-name": "Icon"/.test(toElement(renamed, 'tag', { naming: ELEMENT, library: {} })));
{ const flush = { ...renamed, props: { flush: { type: 'boolean', default: false, figma: 'Flush' } }, variants: [{ when: { flush: true }, set: { 'mark.name': null } }] };
  const out = toReact(flush, 'tag', { naming: CLASS, library: {} });
  ok('a name a variant takes away is empty there, the design\'s elsewhere: the reading names the layer as each combination does', /data-figma-name=\{flush \? "" : "Icon"\}/.test(out), out); }
// a part only variants add, under a name of its own in one and none in another (a spacer's "Rectangle " at one size)
{ const sized = { ...renamed, props: { size: { type: 'enum', values: ['s', 'm', 'l'], default: 's', figma: 'Size' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { size: 'm' }, add: { mark: { kind: 'graphic', parent: 'root' } } }, { when: { size: 'l' }, add: { mark: { kind: 'graphic', parent: 'root', name: 'Rectangle ' } } }] };
  const out = toReact(sized, 'tag', { naming: CLASS, library: {} });
  ok('a part variants add under names of their own carries each add\'s name there, none where it has none', out.includes('data-figma-name={(size === "l") ? "Rectangle " : ""}'), out); }
// an add after a rename, both at one combination: the later one names the part there, as expand applies them
{ const later = { ...renamed, props: { tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' }, size: { type: 'enum', values: ['s', 'l'], default: 's', figma: 'Size' } }, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', name: 'Mark' } },
    variants: [{ when: { tone: 'b' }, set: { 'mark.name': 'Bar' } }, { when: { size: 'l' }, add: { mark: { kind: 'graphic', parent: 'root', name: 'Rectangle ' } } }] };
  const out = toReact(later, 'tag', { naming: CLASS, library: {} });
  const back = { ...later, variants: [later.variants[0], { when: { size: 'l' }, add: { mark: { kind: 'graphic', parent: 'root', name: 'Mark' } } }] };
  const outBack = toReact(back, 'tag', { naming: CLASS, library: {} });
  ok('…and an add under the part\'s own name after a rename gives that name back there', /data-figma-name=\{\(size === "l"\) \? "Mark" : \(\(tone === "b"\) \? "Bar" : "Mark"\)\}/.test(outBack), outBack);
  ok('an add after a rename names the part where both hold, as the design applies them', /data-figma-name=\{\(size === "l"\) \? "Rectangle " : \(\(tone === "b"\) \? "Bar" : "Mark"\)\}/.test(out), out); }
// a rename a variant sets where an add gives its own name: the rename is the layer's name there
{ const both = { ...renamed, props: { size: { type: 'enum', values: ['s', 'm', 'l'], default: 's', figma: 'Size' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { size: 'm' }, add: { mark: { kind: 'graphic', parent: 'root' } } }, { when: { size: 'l' }, add: { mark: { kind: 'graphic', parent: 'root', name: 'Rectangle ' } } }, { when: { size: 'l' }, set: { 'mark.name': 'Bar' } }] };
  const out = toReact(both, 'tag', { naming: CLASS, library: {} });
  ok('a rename set where an add names its part wins there', /data-figma-name=\{\(size === "l"\) \? "Bar" : /.test(out), out); }
const quoted = { ...renamed, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', name: 'Say "hi" {x}' }, label: { kind: 'text', parent: 'root', content: 'Tag' } } };
const placedNamed = { component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, lead: { kind: 'instance', parent: 'root', component: 'Pill', name: 'Leading pill' } }, variants: [], folder: 'row' };
ok('the name travels in React too, braced where it holds quotes, on a placed component, and a part with no name has none',
  /data-figma-name=\{"Say \\"hi\\" \{x\}"\}/.test(toReact(quoted, 'tag', { naming: CLASS, library: {} }))
  && /<Pill className="[^"]*" data-figma-name="Leading pill"/.test(toReact(placedNamed, 'row', { naming: CLASS, library: { Pill: pill, Row: placedNamed } }))
  && (toReact(quoted, 'tag', { naming: CLASS, library: {} }).match(/data-figma-name/g) || []).length === 1);
ok('no condition loses its brackets to the not before it', folders.every((f) => !/!\w+ ===/.test(toReact(library[Object.keys(library).find((k) => library[k].folder === f)], f, { naming: CLASS, library }))));

/* ── what a real library taught it: a contract for each shape, as the snapshot writes them ── */
const glyph = (name) => ({ kind: 'instance', component: `Icon/${name}`, with: { Size: '16' } });
const shapes = {
  'Icon button': { component: 'Icon button', props: {
    icon20: { type: 'instance', figma: 'Icon (20)', swaps: ['content/icon'] }, icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['content/icon'] },
    size: { type: 'enum', values: ['md', 'sm'], figmaValues: ['md', 'sm'], default: 'md', figma: 'Size' }, disabled: { type: 'boolean', default: false, figma: 'Disabled', axis: true },
  }, anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/icon': { ...glyph('plus'), parent: 'content', swappedBy: 'icon20' } }, variants: [{ when: { size: 'sm' }, set: { 'content/icon.swappedBy': 'icon16' } }] },
  Field: { component: 'Field', props: {
    placeholder: { type: 'string', default: 'Search', figma: 'Placeholder', sets: ['box/placeholder'] }, value: { type: 'string', figma: 'Value', sets: ['box/value'] },
    hasValue: { type: 'boolean', default: false, figma: 'Has value', axis: true },
  }, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' }, 'box/placeholder': { kind: 'text', parent: 'box', content: 'Search' } },
  variants: [{ when: { hasValue: true }, add: { 'box/value': { kind: 'text', parent: 'box', content: 'Value' } }, remove: ['box/placeholder'] }] },
  Stepper: { component: 'Stepper', props: {
    showNote: { type: 'boolean', default: true, figma: 'Show note', shows: ['note'] },
    showMore: { type: 'boolean', default: false, figma: 'Show more', shows: ['more', 'more/hint'] },
    actionsSlot: { type: 'slot', figma: 'Actions slot' },
    state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', figmaValues: ['Rest', 'Focus'], role: 'interaction', pointer: ['focus'], figma: 'State' },
  }, anatomy: {
    root: { kind: 'container' },
    less: { kind: 'instance', component: 'Icon button', parent: 'root', order: 0, with: { 'Icon (20)': 'plus', 'Icon (16)': 'minus', Disabled: 'True' }, withKeys: { 'Icon (20)': 'k-plus', 'Icon (16)': 'k-minus' } },
    'less/content/icon': { ...glyph('minus'), key: 'k-minus', parent: 'less/content' },
    find: { kind: 'instance', component: 'Field', parent: 'root', order: 1, with: { Value: 'Ada', 'Has value': 'False' } },
    note: { kind: 'text', parent: 'root', order: 2, content: 'Note' },
    chevron: { ...glyph('chevron-down'), parent: 'root', order: 3 },
  }, variants: [
    { when: { showMore: true }, add: { more: { kind: 'container', parent: 'root', order: 4 }, 'more/hint': { kind: 'text', parent: 'more', content: 'Hint' }, 'showMoreActionsSlot': { kind: 'slot', parent: 'root', order: 5 } } },
    { when: { showNote: false }, remove: ['note'] },
    { when: { state: 'focus' }, remove: ['chevron'], add: { 'less/inner/actionsSlot': { kind: 'slot', parent: 'less' } } },
  ] },
};
// (under their library's settings: its Icon button a <button>, its Field's Placeholder and Value a text entry's)
for (const c of Object.values(shapes)) PROJECTS.recordSettings(c, { ...HOUSE, elements: { 'Icon button': 'button' }, textEntry: { placeholder: 'Placeholder', value: 'Value' } });
// (2026-12-11, S2 NG-b: what no source states is never written and always said: unsaidOf lists it, each in the file's own
// gap list, which eval counts out of strict; rows 9, 15, 35, 44 of the no-guess audit)
{ const held = PROJECTS.recordSettings({ component: 'Held', folder: 'held', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, HOUSE);
  const c = PROJECTS.recordSettings({ component: 'Row', folder: 'row', props: {
      label: { type: 'string', figma: 'Label', sets: ['label'] }, title: { type: 'string', figma: 'Title', sets: ['title'] }, gap: { type: 'number', figma: 'Gap' }, tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } },
    anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{label}', typography: 'literal 14/0 regular Inter' }, title: { kind: 'text', parent: 'root', content: 'Hello', typography: 'literal 14/20 regular Inter' },
      held: { kind: 'instance', parent: 'root', component: 'Held' }, mark: { kind: 'instance', parent: 'root', component: 'Star' } },
    variants: [{ when: { tone: 'b' }, set: { 'title.typography': 'literal 16/0 bold Inter', 'held.component': 'Moon' } }] }, HOUSE);
  const lib = { Held: held, Row: c }, said = unsaidOf(c, lib).map((u) => `${u.kind} ${u.at}`).sort().join(', ');
  const out = toElement(c, 'row', { naming: ELEMENT, library: lib }), react = toReact(c, 'row', { naming: CLASS, library: lib });
  ok('unsaidOf: a placed component no library holds (and one a variant swaps in), a string with no default nor words, a number with no default and a text at Auto line height, each said in the file; nothing else',
    said === 'line-height label, line-height title, no-default props.gap, no-default props.label, unread-library held, unread-library mark' && unsaidOf(c, lib).every((u) => out.includes(u.why))
    && /"data-icon": "Star"/.test(out) && !/aria-hidden/.test(out) && /\blabel,/.test(react) && !/label = ""/.test(react) && /\bgap,/.test(react) && !/gap = 0/.test(react), JSON.stringify([said, out.split('\n').slice(0, 12)]));
  { const t = (lineHeight) => ({ kind: 'text', parent: 'root', content: 'A', typography: { fontFamily: { token: 'Font/sans' }, fontSize: 14, fontWeight: 400, lineHeight } });
    const held = { component: 'Held', folder: 'held', props: { size: { type: 'enum', values: ['s', 'm'], default: 'm', figma: 'Size' } }, anatomy: { root: { kind: 'container' }, auto: t(0), set: t(20), bound: t({ token: 'Font/line' }), turned: t(20) }, variants: [{ when: { size: 's' }, set: { 'turned.typography': t(0).typography }, add: { more: t(0) } }] };
    const autos = unsaidOf(held, {}).filter((u) => u.kind === 'line-height').map((u) => u.at).sort().join();
    ok('…an Auto line height in a text held by its fields is said too, at the defaults, in a variant and on a part one adds; a stated or a bound one is not', autos === 'auto,more,turned', autos); }
  ok('…and with no library given, no placed component is taken for another library\'s', !unsaidOf(c).some((u) => u.kind === 'unread-library')); }
// (2026-12-19: a text at Auto line height whose face the project serves a file of is written at the px Figma draws it
// at, the font's hhea box at that size rounded, a half up (figma-fact:auto-line-height-is-hhea, line-box.mjs), and not
// said; where no served file is that face (another family, weight or style), or its file cannot say, it stays normal
// and said, as before)
{ const font = (o = {}) => face('Synthetic Line', { ascender: 1100, ...o });
  const faces = { css: `@font-face { font-family: 'Synthetic Line'; font-weight: 400; font-style: normal; src: url("fonts/a.woff2") format('woff2'); unicode-range: U+0000-00FF; }\n@font-face { font-family: 'Synthetic Line'; font-weight: 400; src: url("fonts/b.woff") format('woff'); unicode-range: U+0100-017F; }\n@font-face { font-family: "Typo Line"; font-weight: 300 700; src: url("fonts/t.ttf"); }\n@font-face { font-family: 'Lost Line'; src: url("fonts/gone.woff2"); }\n`,
    files: { 'fonts/a.woff2': wrap(font(), 'woff2'), 'fonts/b.woff': wrap(font(), 'woff'), 'fonts/t.ttf': face('Typo Line', { ascender: 1100, useTypo: true }) } };
  const c = PROJECTS.recordSettings({ component: 'Lines', folder: 'lines', props: { size: { type: 'enum', values: ['s', 'm'], default: 'm', figma: 'Size' } },
    anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'AI', typography: 'literal 12/0 regular Synthetic Line' }, bold: { kind: 'text', parent: 'root', content: 'B', typography: 'literal 12/0 bold Synthetic Line' },
      slant: { kind: 'text', parent: 'root', content: 'I', typography: 'literal 12/0 regular italic Synthetic Line' }, typo: { kind: 'text', parent: 'root', content: 'T', typography: 'literal 12/0 regular Typo Line' },
      lost: { kind: 'text', parent: 'root', content: 'L', typography: 'literal 12/0 regular Lost Line' }, set: { kind: 'text', parent: 'root', content: 'S', typography: 'literal 12/18 regular Synthetic Line' } },
    variants: [{ when: { size: 's' }, set: { 'label.typography': 'literal 5/0 regular Synthetic Line' } }] }, HOUSE);
  const lined = autoLined(c, autoLines(faces)), said = unsaidOf(lined, {}).filter((u) => u.kind === 'line-height').map((u) => u.at).sort().join(', ');
  const css = toCss(lined, 'lines', { naming: ELEMENT, library: { Lines: lined } }), rule = (id) => (css.match(new RegExp(`\\[data-part="${id}"\\]\\s*\\{[^}]*\\}`)) || [''])[0];
  ok('a text at Auto whose face the project serves is written at the px Figma draws it at (12 px on a 1.3 hhea box: 15.6, 16; 5 px: 6.5, 7, a half up) and not said; another weight, an italic, a face whose USE_TYPO_METRICS box differs, or one no file is served for, stay normal and said',
    lined.anatomy.label.typography === 'literal 12/16 regular Synthetic Line' && lined.variants[0].set['label.typography'] === 'literal 5/7 regular Synthetic Line'
    && lined.anatomy.set.typography === 'literal 12/18 regular Synthetic Line' && said === 'bold, lost, slant, typo'
    && /line-height: 1rem;/.test(rule('label')) && /line-height: normal;/.test(rule('bold')), JSON.stringify([said, rule('label'), rule('bold'), lined.anatomy.label.typography]));
  // (its icons' key defined unenumerable, as withProjectIcons defines it: a spread dropped it, and every icon of a project
  // with its own icons drew as a bare span on the self leg, 2026-12-19)
  const L = Object.defineProperty({ Lines: c, lines: c, [Symbol.for('x')]: 1 }, Symbol.for('icons'), { value: 'I' }), LL = autoLinedLibrary(L, faces);
  ok('…a library so resolved keeps one contract under two names one, and its symbol keys, an unenumerable one too; a contract nothing moves is itself',
    LL.Lines === LL.lines && LL.Lines !== c && LL[Symbol.for('x')] === 1 && LL[Symbol.for('icons')] === 'I' && autoLined(c, () => null) === c);
  // (a library's own settings, carried on the contract under a symbol (projects.cjs recordSettings), stay on the
  // contract resolved: a root a "fill" library stretches is still stretched, never read under the house's)
  const own = { ...HOUSE, rootWidth: 'fill' }, fill = PROJECTS.recordSettings({ component: 'Wide', folder: 'wide', props: {},
    anatomy: { root: { kind: 'container', width: 120, layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', content: 'AI', typography: 'literal 12/0 regular Synthetic Line' } }, variants: [] }, own);
  const wide = autoLined(fill, autoLines(faces)), wideCss = toCss(wide, 'wide', { naming: ELEMENT, library: { Wide: wide } });
  ok('…a contract so resolved keeps its library\'s settings: a "fill" library\'s root is drawn at its container\'s width, as the contract unresolved is',
    wide !== fill && wide[Symbol.for('toolkit.librarySettings')] === own && wide.anatomy.label.typography === 'literal 12/16 regular Synthetic Line'
    && !/inline-size: 7\.5rem/.test(wideCss) && !/inline-size: 7\.5rem/.test(toCss(fill, 'wide', { naming: ELEMENT, library: { Wide: fill } })), wideCss.slice(0, 400));
  // covers report e80023f3: the self leg (from-code --self) wrote its page from contracts with no library's settings on them
  { const { selfSiteFiles } = await import('./site.mjs'), { contractLibrary } = await import('./layers.mjs'), { contracts } = await import('./official.mjs'), root = fs.mkdtempSync(path.join(os.tmpdir(), 'to-markup-self-')), comps = path.join(root, 'components');
    const text = (content) => ({ root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', content, typography: 'literal 12/0 regular Synthetic Line' } });
    const action = { component: 'Routed action', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figma: 'State' } }, anatomy: text('Do'), variants: [{ when: { state: 'hover' }, set: { 'root.opacity': 0.5 } }] };
    const bar = { component: 'Routed bar', props: {}, anatomy: { ...text('Bar'), action: { kind: 'instance', parent: 'root', component: 'Routed action', with: { State: 'rest' } } }, variants: [] };
    // (drawn here and now: a component kept from an earlier run, site.mjs DRAWN_CACHE, would say nothing)
    const warn = console.warn, said = [], kept = process.env.TOOLKIT_SELF_DRAWN_CACHE;
    try {
      process.env.TOOLKIT_SELF_DRAWN_CACHE = '0';
      for (const [f, c] of [['routed-action', action], ['routed-bar', bar]]) { fs.mkdirSync(path.join(comps, f), { recursive: true }); fs.writeFileSync(path.join(comps, f, 'contract.json'), JSON.stringify(c)); }
      console.warn = (x) => said.push(x);
      const settingsOf = PROJECTS.librarySettingsFor(comps), stored = contracts({ projectDir: root, paths: { components: comps } });
      const files = selfSiteFiles(autoLinedLibrary(contractLibrary(stored.map(({ folder, contract }) => [folder, contract])), faces), 'routed-bar', { settingsOf });
      console.warn = warn;
      ok('the self leg writes a stored component and the one it places under their library\'s settings, never the house\'s for want of any', Object.keys(files).some((f) => f.includes('routed-action')) && !said.some((x) => /handed in with no library's settings/.test(x)), said.join('\n'));
    } finally { console.warn = warn; if (kept === undefined) delete process.env.TOOLKIT_SELF_DRAWN_CACHE; else process.env.TOOLKIT_SELF_DRAWN_CACHE = kept; fs.rmSync(root, { recursive: true, force: true }); }
  }
  // (a face is matched as served.mjs faceFits matches the browser's: a data: source is served, a source that is no
  // font read here (an .eot fallback) is passed over, and a stretched face serves no Figma text, which sets no stretch)
  const at12 = { size: 12, cssWeight: 400, italic: false, family: 'Data Line' };
  const data = `data:font/woff;base64,${wrap(face('Data Line', { ascender: 1100 }), 'woff').toString('base64')}`;
  const more = { css: `@font-face { font-family: 'Data Line'; src: url("fonts/old.eot") format('embedded-opentype'), url("${data}") format('woff'); }\n@font-face { font-family: 'Narrow Line'; font-stretch: condensed; src: url("fonts/n.ttf"); }\n@font-face { font-family: 'Narrow Line'; font-stretch: 50% 100%; src: url("fonts/w.ttf"); }`,
    files: { 'fonts/old.eot': Buffer.from('not a font file read here'), 'fonts/n.ttf': face('Narrow Line', { ascender: 900 }), 'fonts/w.ttf': face('Narrow Line', { ascender: 1300 }) } };
  ok('…a data: source is served, an .eot beside it passed over, and a face held to the text\'s stretch, normal (a condensed one skipped, a range taking in 100% kept)',
    autoLines(more)(at12) === 16 && autoLines(more)({ ...at12, family: 'Narrow Line' }) === 18, JSON.stringify([autoLines(more)(at12), autoLines(more)({ ...at12, family: 'Narrow Line' })]));
  // (a text held by its fields, one of them a token: the line its own values give, wherever the contract says one; a size,
  // weight or family no value is held for gives none)
  const fields = { fontFamily: 'Synthetic Line', fontSize: 12, fontWeight: 400, fontStyle: { token: 'Type/style' }, lineHeight: 0 };
  const byField = (typography, more = {}) => autoLined({ component: 'F', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'AI', typography, ...more } }, variants: [{ when: {}, set: { 'label.typography': { ...fields, fontSize: 5 } } }] }, autoLines(faces));
  const held = byField(fields, { styledTextSegments: [{ start: 0, end: 1, typography: fields }, { start: 1, end: 2, typography: { ...fields, lineHeight: 18 } }] });
  // covers to-code: line-height-auto
  ok('…a text held by its fields at Auto is given the same px, in a variant and a part of its words too; one whose size, weight or family is a token or unsaid, an italic no file serves, or a height of its own stays as it is',
    isDeepStrictEqual(held.anatomy.label.typography, { ...fields, lineHeight: 16 }) && held.variants[0].set['label.typography'].lineHeight === 7 && held.anatomy.label.styledTextSegments.map((r) => r.typography.lineHeight).join() === '16,18'
    && [{ fontSize: 'Type/size' }, { fontSize: 'clamp(1rem, 2vw, 2rem)' }, { fontWeight: 'Type/weight' }, { fontWeight: undefined }, { fontFamily: { token: 'Type/family' } }, { fontFamily: 'Lost Line' }, { italic: true }, { lineHeight: 'Type/line' }, { lineHeight: '150%' }].every((o) => isDeepStrictEqual(byField({ ...fields, ...o }).anatomy.label.typography, { ...fields, ...o })), JSON.stringify(held));
  ok('…a face whose files disagree on their box is not known', autoLines({ ...faces, files: { ...faces.files, 'fonts/b.woff': wrap(font({ ascender: 900 }), 'woff') } })({ size: 12, cssWeight: 400, italic: false, family: 'Synthetic Line' }) === null); }
// (2026-12-15: an unread-library gap says the cause Figma's REST API gave for its key, where the store records one:
// a library file the project does not route, a library this account cannot open (403), or no published component (404);
// probed on two community libraries' copies: an organisation's Focus ring set 403, a copy's own unpublished set 404)
{ const c = PROJECTS.recordSettings({ component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container' },
      ring: { kind: 'instance', parent: 'root', component: 'Focus ring', key: 'K403' }, grip: { kind: 'instance', parent: 'root', component: 'Resizer', key: 'K404' },
      logo: { kind: 'instance', parent: 'root', component: 'Logo', key: 'K200' }, star: { kind: 'instance', parent: 'root', component: 'Star', key: 'KNONE' } },
    variants: [] }, HOUSE);
  const tokens = { _meta: { unreadKeys: { K403: { status: 403 }, K404: { status: 404 }, K200: { status: 200, file: 'FILEB' } } } };
  const lib = { Bar: c };
  Object.defineProperty(lib, ORIGINS, { value: originsOf(tokens) });
  const why = Object.fromEntries(unsaidOf(c, lib).filter((u) => u.kind === 'unread-library').map((u) => [u.at, u.why]));
  ok('an unread-library gap says Figma\'s cause for its key: 403 a library this account cannot open, 404 no published component, 200 the file it names; none recorded, none said',
    /Focus ring, a component no library the project reads holds \(Figma's REST API refuses its key, 403: it is published in a library this Figma account cannot open\): drawn/.test(why.ring)
    && /Resizer, a component no library the project reads holds \(Figma's REST API finds no published component with its key, 404/.test(why.grip)
    && /Logo, a component no library the project reads holds \(Figma's REST API places its key in library file FILEB, which the project does not route\)/.test(why.logo)
    && /Star, a component no library the project reads holds: drawn/.test(why.star)
    && unsaidOf(c, lib).filter((u) => u.kind === 'unread-library').map((u) => u.key).join() === 'K403,K404,K200,KNONE'
    && originsOf({ _meta: {} }) === null && originsOf(null) === null, JSON.stringify(why)); }
// (2026-12-17: a variant that places a held component at another key, its name kept, where no library holds that key (a
// carbon time picker's Select menu at Warning): said as unread-library with that key, as a swap by name is; one whose key
// the library holds, or the base's own, says nothing)
{ const held = PROJECTS.recordSettings({ component: 'Held', folder: 'held', figma: { key: 'K1' }, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, HOUSE);
  const c = PROJECTS.recordSettings({ component: 'Pick', folder: 'pick', props: { tone: { type: 'enum', values: ['a', 'b', 'c'], default: 'a', figma: 'Tone' } },
    anatomy: { root: { kind: 'container' }, held: { kind: 'instance', parent: 'root', component: 'Held', key: 'K1' } },
    variants: [{ when: { tone: 'b' }, set: { 'held.key': 'K2' } }, { when: { tone: 'c' }, set: { 'held.key': 'K1' } }] }, HOUSE);
  const lib = { Held: held, Pick: c }, u = unsaidOf(c, lib).filter((x) => x.kind === 'unread-library');
  const out = toElement(c, 'pick', { naming: ELEMENT, library: lib });
  ok('a variant placing a held component at a key no library holds is said unread-library with that key; the held key says nothing',
    u.map((x) => `${x.at} ${x.key}`).join() === 'held K2' && /Held, which a variant places at another key, a component no library the project reads holds/.test(u[0].why) && out.includes(u[0].why), JSON.stringify(u)); }
// (2026-12-17: a prop whose id is no name code can use, carbon's Aspect ratio `50% height` → `50Height`, threw and stopped the
// whole leg; now no argument is written for it, nothing renamed, and it is said in the file's gap list as unusable-name)
{ const c = PROJECTS.recordSettings({ component: 'Ratio', folder: 'ratio', props: { tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' },
      '50Height': { type: 'enum', values: ['no', 'yes'], default: 'yes', figma: '50% height', figmaValues: ['No', 'Yes'] } },
    anatomy: { root: { kind: 'container', height: 100 } }, variants: [{ when: { '50Height': 'no' }, set: { 'root.height': 50 } }] }, HOUSE);
  let got = null, err = null;
  try { got = { keys: propsOf(c).map((x) => x.key).join(), u: unsaidOf(c, { Ratio: c }), react: toReact(c, 'ratio', { naming: CLASS }), el: toElement(c, 'ratio', { naming: ELEMENT }) }; } catch (e) { err = e; }
  ok('a prop whose code name is no identifier is no argument and an unusable-name gap naming its Figma prop, in the file; nothing thrown, nothing renamed',
    !err && got.keys === 'tone' && got.u.map((x) => `${x.kind} ${x.at}`).join() === 'unusable-name props.50Height' && /^50% height: its code name, "50Height", is no name code can use/.test(got.u[0].why)
    && got.react.includes(got.u[0].why) && got.el.includes(got.u[0].why) && !/\b50Height\b(?!")/.test(got.react.replace(got.u[0].why, '')), err ? err.message : JSON.stringify(got && got.u)); }
// (review of 34e44c67: a holder giving a placed component a value for a prop whose code name is unusable passes nothing,
// so the placed one draws at its default; said at that instance, base or variant)
{ const ratio = PROJECTS.recordSettings({ component: 'Ratio', folder: 'ratio', figma: { key: 'KR' }, props: { tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' },
      '50Height': { type: 'enum', values: ['no', 'yes'], default: 'yes', figma: '50% height', figmaValues: ['No', 'Yes'] } }, anatomy: { root: { kind: 'container' } }, variants: [] }, HOUSE);
  const card = PROJECTS.recordSettings({ component: 'Card', folder: 'card', props: { big: { type: 'boolean', default: false, figma: 'Big' } },
    anatomy: { root: { kind: 'container' }, ratio: { kind: 'instance', parent: 'root', component: 'Ratio', key: 'KR', with: { '50% height': 'No', Tone: 'b' } } },
    variants: [{ when: { big: true }, set: { 'ratio.with': { '50% height#1:2': 'Yes' } } }] }, HOUSE);
  const lib = { Ratio: ratio, Card: card }, u = unsaidOf(card, lib).filter((x) => x.kind === 'unusable-name');
  ok('a value given a placed component for a prop whose code name is unusable is said at that instance, once',
    u.map((x) => x.at).join() === 'ratio.with.50Height' && /Ratio's 50% height, given "No" here: its code name, "50Height", is no name code can use/.test(u[0].why), JSON.stringify(u)); }
// (report 35b223f5: a value or a prop the placed component does not have was dropped unsaid, so it drew at its default)
{ const rec = (c) => PROJECTS.recordSettings(c, HOUSE);
  const badge = rec({ component: 'Badge', folder: 'badge', figma: { key: 'KB' }, props: { size: { type: 'enum', values: ['sm', 'md'], default: 'sm', figma: 'Size', figmaValues: ['SM', 'MD'] }, on: { type: 'boolean', default: false, figma: 'On' } }, anatomy: { root: { kind: 'container' } }, variants: [] });
  const other = rec({ component: 'Other', folder: 'other', figma: { key: 'KO' }, props: { gone: { type: 'string', default: 'a', figma: 'Gone' } }, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: '{gone}' } }, variants: [] });
  const wrap = rec({ component: 'Wrap', folder: 'wrap', figma: { key: 'KW' }, props: {}, anatomy: { root: { kind: 'container' }, badge: { kind: 'instance', parent: 'root', order: 0, component: 'Badge', key: 'KB', with: { Size: 'SM' } } }, variants: [] });
  const at = (w, variants = []) => rec({ component: 'Host', folder: 'host', props: { big: { type: 'boolean', default: false, figma: 'Big' } }, anatomy: { root: { kind: 'container' }, badge: { kind: 'instance', parent: 'root', order: 0, component: 'Badge', key: 'KB', with: w } }, variants });
  const lacks = (c) => { const L = { Badge: badge, Other: other, Wrap: wrap, Host: c }, u = unsaidIn(c, { library: L }).filter((x) => /^no-such-/.test(x.kind)), file = toElement(c, 'host', { naming: ELEMENT, library: L }), react = toReact(c, 'host', { naming: CLASS, library: L, stylesheet: 'x.css' }); return { u: u.map((x) => `${x.kind} ${x.at}`).join(), filed: u.every((x) => file.includes(x.why) && react.includes(x.why)), inFile: u.every((x) => file.includes(x.why)), react, why: u.map((x) => x.why).join('\n'), file }; };
  const base = lacks(at({ Size: 'XL', Gone: 'x' }));
  ok('a value and a prop a placed component does not have are each said where they are given, in both files, and neither is written',
    base.u === 'no-such-value badge.with.Size,no-such-prop badge.with.Gone' && base.filed && /badge: Badge's Size, given "XL"/i.test(base.why) && !/size: "XL"/.test(base.file), base.u + base.why);
  const varied = lacks(at({ Size: 'MD' }, [{ when: { big: true }, set: { 'badge.with': { Size: 'XL', On: 'Perhaps' } } }]));
  ok('…a variant\'s the same, a boolean given a word that is neither true nor false among them, never taken for false', varied.u === 'no-such-value badge.with.Size,no-such-value badge.with.On' && varied.filed, varied.u + varied.why);
  const swapped = lacks(at({ Size: 'MD' }, [{ when: { big: true }, set: { 'badge.component': 'Other', 'badge.key': 'KO', 'badge.with': { Gone: 'x' } } }]));
  ok('…a variant that swaps in another component is held to that one, which has the prop', swapped.u === '', swapped.u + swapped.why);
  const nest = lacks(rec({ component: 'Host', folder: 'host', props: {}, anatomy: { root: { kind: 'container' }, wrap: { kind: 'instance', parent: 'root', order: 0, component: 'Wrap', key: 'KW' },
    'wrap/badge': { kind: 'instance', parent: 'wrap', order: 0, component: 'Badge', key: 'KB', with: { Size: 'XL', Gone: 'x' } } }, variants: [] }));
  // (React passes nothing inside a placed component, and says so of the part whole)
  ok('…and one given inside a placed component, by the same words', nest.u === 'no-such-value wrap/badge.with.Size,no-such-prop wrap/badge.with.Gone' && nest.inFile && /Badge: drawn here inside Wrap, which has no prop for it/.test(nest.react), nest.u + nest.why);
  const fine = lacks(at({ Size: 'MD', 'On#1:2': 'True' }));
  ok('…while what it has is written and nothing said', fine.u === '' && /size: "md"/.test(fine.file) && /on: true/.test(fine.file), fine.u + fine.file); }
// (2026-12-11, S2 NG-b review: two values and nothing saying which, refused and counted with the rest; names exact)
{ const rec = (c) => PROJECTS.recordSettings(c, HOUSE);
  // (two swaps of one layer merge into one icon prop, the per-size rule: no ambiguity there)
  const twin = rec({ component: 'Twin', folder: 'twin', props: { a: { type: 'instance', figma: 'A', swaps: ['g'] }, b: { type: 'instance', figma: 'B', swaps: ['g'] } }, anatomy: { root: { kind: 'container' }, g: { kind: 'instance', parent: 'root', component: 'Star' } }, variants: [] });
  const tw = unsaidIn(twin, { library: { Twin: twin } }), out = toElement(twin, 'twin', { naming: ELEMENT, library: { Twin: twin } });
  ok('the file\'s gap list and eval\'s count are one list (unsaidIn): every entry said in the file, every unsaidOf entry among them',
    tw.length > 0 && tw.every((u) => out.includes(u.why)) && unsaidOf(twin, { Twin: twin }).every((u) => tw.some((v) => v.why === u.why)), JSON.stringify(tw));
  // a slot prop two layers are named for, neither bound
  const two = rec({ component: 'Two', folder: 'two', props: { body: { type: 'slot', figma: 'Body' } }, anatomy: { root: { kind: 'container' }, a: { kind: 'container', parent: 'root' }, 'a/body': { kind: 'slot', parent: 'a' }, b: { kind: 'container', parent: 'root' }, 'b/body': { kind: 'slot', parent: 'b' } }, variants: [] });
  ok('a slot prop two layers are named for, neither bound, is placed in neither: unbound-slot', unsaidOf(two).some((u) => u.kind === 'unbound-slot' && u.at === 'props.body'));
  // a placed component's prop given under another case
  const tag = rec({ component: 'Tag', folder: 'tag', props: { tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } }, anatomy: { root: { kind: 'container' } }, variants: [] });
  const row = rec({ component: 'Row', folder: 'row', props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'instance', parent: 'root', component: 'Tag', with: { tone: 'b' } }, u: { kind: 'instance', parent: 'root', component: 'Tag', with: { Tone: 'b' } } }, variants: [] });
  const r = toReact(row, 'row', { naming: CLASS, library: { Tag: tag, Row: row } });
  const no = [];
  ok('a placed component\'s prop is given under its own Figma name only, never one in another case, which is said', /<Tag className="ds-row__u" tone="b" \/>/.test(r) && /<Tag className="ds-row__t" \/>/.test(r)
    && JSON.stringify(givenOf(tag, { Tone: 'b' })) === '{"tone":"b"}' && JSON.stringify(givenOf(tag, { tone: 'b' }, {}, undefined, undefined, { refuse: (why, l) => no.push(l.kind) })) === '{}' && no.join() === 'no-such-prop', r.split('\n').filter((l) => /<Tag/.test(l)).join('\n') + no);
  // a string prop setting two layers that draw different words
  const words = rec({ component: 'W', folder: 'w', props: { label: { type: 'string', figma: 'Label', sets: ['x', 'y'] } }, anatomy: { root: { kind: 'container' }, x: { kind: 'text', parent: 'root', content: 'One' }, y: { kind: 'text', parent: 'root', content: 'Two' } }, variants: [] });
  const same = rec({ ...words, props: { label: { type: 'string', figma: 'Label', sets: ['x', 'y'] } }, anatomy: { ...words.anatomy, y: { ...words.anatomy.y, content: 'One' } } });
  ok('a string prop with no default takes the words its layers draw only where all draw the same, never the first layer\'s', propsOf(words).find((x) => x.key === 'label').default === undefined && unsaidOf(words).some((u) => u.kind === 'no-default') && propsOf(same).find((x) => x.key === 'label').default === 'One' && !unsaidOf(same).length);
  // a boolean the design gives no default
  const flag = rec({ component: 'Flag', folder: 'flag', props: { open: { type: 'boolean', figma: 'Open' } }, anatomy: { root: { kind: 'container' } }, variants: [] });
  ok('a boolean with no default stated has none, never false taken for it: said and counted', propsOf(flag).find((x) => x.key === 'open').default === undefined && unsaidOf(flag).some((u) => u.kind === 'no-default' && u.at === 'props.open') && !/open = false/.test(toReact(flag, 'flag', { naming: CLASS, library: { Flag: flag } }))); }
const iconButton = toReact(shapes['Icon button'], 'icon-button', { naming: CLASS, library: shapes });
ok('an icon Figma keeps one swap of for each size is one icon prop in code, named without its size', /icon\?: string;/.test(iconButton) && !/icon16|icon20/.test(iconButton));
// covers markup: button
// covers kb: code-a11y.accessible-names-and-descriptions.7
// (2026-12-11, S2 NG-b, no-guess rows 24 and 36: the stories gave it the component's name, and a placed one the icon's;
// what it does no design says, so none is written; 2026-12-17, H1: its caller's `label`, which its type requires, figma-standard rule 40)
ok('a control that draws no words requires its name, `label`, by its type (code-standard rule 18); its stories give it none', /^  label: string;$/m.test(iconButton) && !/aria-label/.test(toStories(shapes['Icon button'], 'icon-button', 'react', { library: shapes })) && /export function renderIconButton\(\{ [^}]*\blabel, /.test(toElement(shapes['Icon button'], 'icon-button', { naming: ELEMENT, library: shapes })) && !unsaidOf(shapes['Icon button'], shapes).some((u) => u.kind === 'accessible-name'), iconButton);
const stepper = toReact(shapes.Stepper, 'stepper', { naming: CLASS, library: shapes });
// covers markup: button
// covers kb: code-a11y.accessible-names-and-descriptions.7
ok('a placed icon is the one the instance draws, and the placed control is given the name its holder\'s caller gives, required there', /<IconButton className="ds-stepper__less" icon="minus" disabled label=\{lessLabel\} \/>/.test(stepper) && /^  lessLabel: string;$/m.test(stepper) && !/frontend-build: Less: Icon button's accessible name/.test(stepper), stepper.split('\n').filter((l) => /IconButton|aria|Label/.test(l)).join('\n'));
ok('a placed field is given its Value only where it is drawn holding one, and then as its first value, never a controlled one', /<Field className="ds-stepper__find" \/>/.test(stepper) && !/ value=/.test(stepper));
ok('a part inside a box drawn under the same condition is not asked it again', /<div className="ds-stepper__more">\n\s*<span className="ds-stepper__hint">/.test(stepper));
ok('a part a "not not" would draw is drawn by the value itself', /\{showNote && \(/.test(stepper) && !/!!/.test(stepper));
// (2026-12-11, S2 NG-b, no-guess row 81: a slot whose layer name only ends like the prop was taken for it; no layer is
// bound to Actions slot here, so none is, never a placed component's slot of the same name either, and the gap says so)
ok('a slot prop no layer is bound to nor named for takes none whose name only ends like it, nor a placed component\'s slot of its name: a gap', !/data-slot="actionsSlot"/.test(stepper) && /frontend-build: Actions slot: no layer is bound to it, nor named for it/.test(stepper) && unsaidOf(shapes.Stepper, shapes).some((u) => u.kind === 'unbound-slot' && u.at === 'props.actionsSlot'), stepper.split('\n').filter((l) => /actions/i.test(l)).join('\n'));
ok('a part a pointer state takes away stays, a gap saying so', /chevron-down/.test(stepper) && /frontend-build: Chevron is taken away at a pointer state/.test(stepper));
{ const border = { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 } };
  const tile = { component: 'Tile', props: { kind: { type: 'enum', values: ['plain', 'framed'], default: 'plain' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
    anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Tile' } }, variants: [{ when: { kind: 'framed' }, add: { border } }, { when: { state: 'hover' }, add: { border } }] };
  const el = toElement(tile, 'tile', { naming: ELEMENT, library: {} });
  ok('a part a pointer state also puts in is held wherever that state draws it, a gap saying the sheet shows it', /\n\s*h\("span", \{ "data-part": "border"/.test(el) && !/kind === "framed"\) && h\("span", \{ "data-part": "border"/.test(el) && /Border is also drawn at a pointer state/.test(el) && Array.isArray(partsOf(tile).get('border').pointerShown));
  // a part only a pointer state draws (a fill at hover): held, at the values that state is drawn with, the sheet's to show
  { const only = { ...tile, variants: [{ when: { state: 'hover', kind: 'framed' }, add: { border } }] };
    const oe = toElement(only, 'tile', { naming: ELEMENT, library: {} });
    ok('a part only a pointer state draws is held where that state draws it, a gap saying the sheet shows it there',
      /kind === "framed"\) && h\("span", \{ "data-part": "border"/.test(oe) && /Border is drawn only at a pointer state: held here/.test(oe) && !/frontend-build: Border, drawn only/.test(oe) && partsOf(only).get('border').pointerHeld); }
  // (a base part the rest take out at a size and a pointer state puts back: held at that size too, as the gap says)
  const icon = { ...tile, anatomy: { ...tile.anatomy, icon: { kind: 'container', parent: 'root' } }, variants: [{ when: { kind: 'framed' }, remove: ['icon'] }, { when: { state: 'hover' }, add: { icon: { kind: 'container', parent: 'root' } } }] };
  const ie = toElement(icon, 'tile', { naming: ELEMENT, library: {} });
  ok('a base part a pointer state puts back over a removal is held past that removal', /\n\s*h\("div", \{ "data-part": "icon"/.test(ie) && !/framed"\)\) && h\("div", \{ "data-part": "icon"/.test(ie) && /Icon is also drawn at a pointer state/.test(ie));
  // (a base part nothing removes, which a pointer state adds again: the sheet hides nothing, so no gap)
  const kept = toElement({ ...icon, variants: [icon.variants[1]] }, 'tile', { naming: ELEMENT, library: {} });
  ok('a base part no variant removes is no pointer-shown gap', !/Icon is also drawn at a pointer state/.test(kept)); }
ok('every placed component the markup draws is imported, and only those', /import \{ IconButton \}/.test(stepper) && /import \{ Field \}/.test(stepper) && (stepper.match(/^import \{/gm) || []).length === 2);
ok('a component with no props of its own has no empty type for them', /export type NoteProps = ComponentPropsWithRef<"span">;/.test(toReact({ component: 'Note', props: {}, anatomy: { root: { kind: 'container' } } }, 'note', { naming: CLASS, library: {} })) && !/type Own = \{\s*\};/.test(toReact({ component: 'Note', props: {}, anatomy: { root: { kind: 'container' } } }, 'note', { naming: CLASS, library: {} })));
ok('a project\'s story types are its Storybook framework\'s, read from its .storybook/main, else its package.json, else the renderer\'s own, said so',
  storybookOf({ devDependencies: { '@storybook/nextjs-vite': '9' } }).name === '@storybook/nextjs-vite' && storybookOf({}).name === '@storybook/react' && storybookOf({}).from === null
  && storybookOf({ devDependencies: { '@storybook/nextjs-vite': '9' } }, "const config = { framework: '@storybook/preact-vite', stories: [] };").name === '@storybook/preact-vite'
  && storybookOf({}, 'export default { framework: { name: getAbsolutePath("@storybook/react-vite"), options: {} } };').name === '@storybook/react-vite'
  && storybookOf({}, 'export default { framework: { name: "@storybook/react-webpack5" } };').from === '.storybook/main' && storybookOf({}, 'export default { framework: { name: "@storybook/react-webpack5" } };').notice === null
  // (review: comments out first; a name after nested options or inside nested calls; one built at run time is none; a
  // notice wherever the main file was not what said it)
  && storybookOf({}, "// framework: '@storybook/vue3-vite',\nexport default { /* framework: 'x' */ framework: '@storybook/react-vite' }").name === '@storybook/react-vite'
  && storybookOf({}, 'export default { framework: { options: { builder: { a: 1 } }, name: getAbsolutePath(join("@storybook/nextjs")) } }').name === '@storybook/nextjs'
  && storybookOf({}, 'const u = "http://x"; export default { framework: "@storybook/react-vite" }').name === '@storybook/react-vite'
  && storybookOf({}, 'export default { framework: `@storybook/${f}` }').from === null && /built at run time/.test(storybookOf({}, 'export default { framework: `@storybook/${f}` }').notice)
  && storybookOf({}, 'module.exports = { "framework": { name: \'@storybook/react-vite\' } };').name === '@storybook/react-vite'
  && storybookOf({}, '{ "framework": { "name": "@storybook/react-vite" } }').name === '@storybook/react-vite'
  && storybookOf({}, 'export default { framework: { options: { tag: "a\\"}" }, name: "@storybook/nextjs" } };').name === '@storybook/nextjs'
  && /no \.storybook\/main/.test(storybookOf({ devDependencies: { '@storybook/nextjs': '9' } }).notice) && /names no framework/.test(storybookOf({ devDependencies: { '@storybook/nextjs': '9' } }, 'export default {}').notice) && /from '@storybook\/react-vite'/.test(toStories(library.Button, 'button', 'react', { library, storybook: '@storybook/react-vite' })));

/* ── a contract written to break out of a comment, and the shapes a review found ── */
const OUT = '*/ globalThis.q=1; /*';
const hostile = { component: 'Tile', props: {
  label: { type: 'string', default: OUT, figma: 'Label', sets: ['label'] },
  tone: { type: 'enum', values: ['a', OUT], default: 'a', figma: 'Tone' },
  count: { type: 'number', default: '0); globalThis.q=1; (0', figma: 'Count' },
  style: { type: 'enum', values: ['filled', 'outlined'], default: 'filled', figma: 'Style' },
  onClick: { type: 'event' }, changed: { type: 'event' },
  state: { type: 'enum', values: ['rest', 'hover', 'loading'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' },
}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'x' }, mark: { kind: 'instance', component: `Icon/${OUT}`, parent: 'root' } },
variants: [{ when: { state: 'hover' }, add: { label: { kind: 'text', parent: 'root', content: 'y' } } }] };
const bare = (code) => code.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const tileReact = toReact(hostile, 'tile-button', { naming: CLASS, library: {} }), tileEl = toElement(hostile, 'tile-button', { naming: ELEMENT, library: {} });
ok('words from the design never end a comment early: none of them is code in either framework\'s file', !bare(tileReact).includes('globalThis.q') && !bare(tileEl).includes('globalThis.q'), bare(tileEl));
{
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'to-markup-parse-')), 'tile.mjs');
  fs.writeFileSync(f, tileEl);
  let parsed = true; try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch { parsed = false; }
  ok('and the web component\'s file parses as a module', parsed);
}
// (2026-12-11, S2 NG-b, no-guess row 91: a default that is no number was written 0; none is written, the gap says so)
ok('a number is a number in code: a default the design wrote that is no number is none, never 0, and said', /\bcount,/.test(tileReact) && !/count = /.test(tileReact) && unsaidOf(hostile).some((u) => u.kind === 'no-default' && u.at === 'props.count'), tileReact.split('\n').filter((l) => /count/.test(l)).join('\n'));
ok('a prop spelt as a name the generated code binds keeps its name to its caller and is bound under another, never bound twice', ((t) => /^  rest\?: string;$/m.test(t) && /\{ rest: rest_ = "x", className, \.\.\.rest \}/.test(t) && /\{rest_\}/.test(t) && !/restOption/.test(t))(toReact({ component: 'R', props: { rest: { type: 'string', default: 'x', figma: 'Rest', sets: ['t'] } }, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root' } } }, 'r', { naming: CLASS, library: {} })));
ok('a DOM handler is the element\'s own, passed with the rest and named once; another event is taken, never reaching an element', (tileReact.match(/\bonClick\b(?!=)/g) || []).length >= 1 && !/onClick, [^}]*onClick,/.test(tileReact) && /changed: _changed/.test(tileReact) && /frontend-build: changed: when it fires/.test(tileReact));
ok('a prop named as an HTML attribute is never the host\'s own attribute', /"data-style": styleOption/.test(tileEl) && !/[{ ,]style: styleOption/.test(tileEl));
ok('a part a pointer state draws again is read without fault', /ds-tile-button__label|data-part": "label"/.test(tileReact + tileEl));
{
  const sheet = toCss({ ...hostile, anatomy: { ...hostile.anatomy, root: { kind: 'container', opacity: 1 } }, variants: [{ when: { tone: OUT }, set: { 'root.opacity': 0.5 } }] }, 'tile-button', { naming: CLASS });
  const notes = sheet.split('\n').filter((l) => l.startsWith('/*'));
  ok('and the stylesheet\'s comments too: each ends only where it is meant to', notes.some((l) => l.includes('globalThis')) && notes.every((l) => l.indexOf('*/') === l.length - 2), notes.join('\n'));
}
{
  // a Figma boolean New or Default is camel-cased into a word JavaScript keeps; a rename lands on no prop's own name
  const words = { component: 'W', props: { new: { type: 'boolean', default: false, figma: 'New' }, default: { type: 'boolean', default: true, figma: 'Default' }, title: { type: 'string', default: 'a', figma: 'Title', sets: ['t'] }, titleOption: { type: 'string', default: 'b', figma: 'Title option', sets: ['u'] }, onPress: { type: 'event' } },
    anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root' }, u: { kind: 'text', parent: 'root' } } };
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'to-markup-words-')), 'w.mjs');
  fs.writeFileSync(f, toElement(words, 'w', { naming: ELEMENT, library: {} }));
  let parsed = true; try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch { parsed = false; }
  const r = toReact(words, 'w', { naming: CLASS, library: {} });
  ok('a prop named as a word JavaScript keeps has that name to its caller, bound under another; one named as another prop\'s renamed name still parses', parsed && /new: new_ = false, default: default_ = true/.test(r) && /^  new\?: boolean;$/m.test(r) && /data-default=\{String\(default_\)\}/.test(r) && !/newOption|defaultOption/.test(r) && /titleOption2/.test(r));
  const php = toSnippet(words, 'w', { naming: KIRBY, library: {} });
  ok('Kirby: a word JavaScript keeps is a variable\'s name like any other', /\$new = \$new \?\? false;/.test(php) && /\$default = \$default \?\? true;/.test(php));
  { const on = (name) => ({ component: 'W', props: { [name]: { type: 'event' } }, anatomy: { root: { kind: 'container' } } }), said = (name) => toReact(on(name), 'w', { naming: CLASS, library: {} });
    ok('an event every element takes in React (onPaste, as onClick) is the element\'s own, passed with the rest: no argument, no gap; a single element\'s own (onClose) is a gap', ['onPaste', 'onClick', 'onToggle'].every((x) => !said(x).includes(x) && /\{\.\.\.rest\}/.test(said(x))) && /frontend-build: onClose: when it fires/.test(said('onClose'))); }
  { const heard = [], put = globalThis.document; globalThis.document = { createElement: () => ({ setAttribute() {}, append() {}, addEventListener: (...a) => heard.push([a[0], !!a[2]].join(':')) }), createElementNS: () => null };
    try { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dom-')), 'dom.mjs'); fs.writeFileSync(f, DOM); const { h } = await import(f); h('span', Object.fromEntries(['onSelect', 'onToggle', 'onDoubleClick', 'onPasteCapture', 'onDoubleClickCapture', 'onGotPointerCapture', 'onGotPointerCaptureCapture', 'onLostPointerCapture'].map((k) => [k, () => {}]))); } finally { globalThis.document = put; }
    ok('web components: each handler passed with the rest is listened for under the event the DOM fires, a …Capture one as it goes down', heard.join() === 'select:false,toggle:false,dblclick:false,paste:true,dblclick:true,gotpointercapture:false,gotpointercapture:true,lostpointercapture:false', heard.join()); }
  ok('an event the DOM does not know (onPress) is the component\'s own, a gap, never a listener', /frontend-build: onPress: when it fires/.test(r));
}

/* ── a condition's simplifying is held to a count (to-markup-when BOXES), 2026-12-22: 16 pairs took 5.4 s ── */
{
  const L = { ref: (n) => n, str: JSON.stringify }, bool = (n) => WHEN.is({ key: n, name: n, type: 'boolean', default: false }, true, L);
  const pairs = (n) => WHEN.not(WHEN.any(...Array.from({ length: n }, (_, i) => WHEN.all(bool(`a${i}`), bool(`b${i}`)))));
  // every state that settles the pairs apart: none on, all on, one side of each on, one pair whole
  const states = (n) => [() => false, () => true, (k) => k[0] === 'a', (k) => k[0] === 'b', ...Array.from({ length: n }, (_, i) => (k) => k.slice(1) === String(i)), ...Array.from({ length: n }, (_, i) => (k) => k === `a${i}`)];
  const at = (code, n, f) => { const names = Array.from({ length: n }, (_, i) => [`a${i}`, `b${i}`]).flat(); return new Function(...names, 'z', `return ${code};`)(...names.map(f), f('z9')); };
  const twice = (n) => WHEN.all(pairs(n), WHEN.any(pairs(n), bool('z'))), right = (n, code, of) => states(n).every((f) => at(code, n, f) === of(f, Array.from({ length: n }, (_, i) => f(`a${i}`) && f(`b${i}`)).some(Boolean)));
  ok('a condition within the count is simplified: what stands beside it settles its second telling', WHEN.whenCode(WHEN.simplified(twice(4))) === WHEN.whenCode(pairs(4)));
  ok('one past the count is written as it came, the count met and not a time, and holds where it should', ((t) => WHEN.simplified(t) === t && WHEN.simplified(t) === t && right(16, WHEN.whenCode(WHEN.simplified(t)), (f, any) => !any))(twice(16)));
  const known = WHEN.knowing(WHEN.EVERYWHERE, bool('z')), past = WHEN.knowing(known, pairs(40));
  ok('what is known past the count is what was known, never less than what can reach there', past === known && known.length === 1);
  const { code } = WHEN.choice([[pairs(16), '1'], [bool('a0'), '2'], [WHEN.not(pairs(16)), '3']], '4');
  ok('and a value picked past it is still the first that holds', right(16, code, (f, any) => (!any ? 1 : f('a0') ? 2 : 3)), code);
}

/* ── what to-markup refuses ── */
ok('React markup is refused element naming, a web component class naming: the sheet would style neither', /class/.test(throws(() => filesFor(library.Button, 'button', { framework: 'react', naming: ELEMENT, library }))) && /element/.test(throws(() => filesFor(library.Button, 'button', { framework: 'web-components', naming: CLASS, library }))));
ok('a custom element with no hyphen in its name is refused (HTML: a valid custom element name)', /hyphen/.test(throws(() => filesFor(library.Button, 'button', { framework: 'web-components', naming: { kind: 'element', prefix: '' }, library }))));
// (2026-12-17: no longer thrown, which stopped a whole leg at one component: said as unusable-name, never written)
{ const x = { component: 'X', props: { 'a}b': { type: 'string' } }, anatomy: { root: { kind: 'container' } } };
  ok('a prop whose name code cannot use is never written into code: no argument, said as unusable-name', propsOf(x).length === 0 && unsaidOf(x).some((u) => u.kind === 'unusable-name' && u.at === 'props.a}b')); }

/* ── a prop's name is its source's, but for a clash with the element it reaches (code-standard rule 9) ── */
{
  const words = ['type', 'title', 'size', 'readOnly', 'tone', 'key', 'page', 'align', 'aria-label'];
  const prop = (k) => ({ type: 'enum', values: ['a', 'b'], default: 'a', figma: k });
  const made = (elements = {}, extra = {}) => PROJECTS.recordSettings({ component: 'It', props: Object.fromEntries(words.filter((k) => !k.includes('-')).map((k) => [k, prop(k)])), anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' } }, ...extra }, { ...HOUSE, elements });
  const renamed = (c, lang) => propsOf(c, {}, lang).filter((x) => x.renamed).map((x) => `${x.name}: ${clashSaid(x.clash)}`);
  ok('a box: type and size keep their names, title gives way to the title every element takes, and what it clashes with is recorded',
    renamed(made()).join() === "titleOption: HTML's title on <div>,keyOption: React's key on <div>,alignOption: HTML's align on <div>", renamed(made()).join());
  ok('a button: type gives way too, being the button\'s own; size and readOnly, an input\'s, stay',
    renamed(made({ It: 'button' })).join() === "typeOption: HTML's type on <button>,titleOption: HTML's title on <button>,keyOption: React's key on <button>", renamed(made({ It: 'button' })).join());
  ok('Kirby: its own page gives way, React\'s key does not', renamed(made(), PHP).join() === "titleOption: HTML's title on <div>,pageOption: Kirby's page on <div>,alignOption: HTML's align on <div>", renamed(made(), PHP).join());
  // an option is drawn as a div in its role, so what a <div> takes counts, not an <option>'s
  ok('an option, drawn as a div in its role, clashes with what a div takes', elementsOf(made({ It: 'option' })).join() === 'div');
  // a text entry is a box and its input: a clash on either counts; the prop that is the input's own attribute is it
  const entry = PROJECTS.recordSettings({ component: 'Ask', props: { placeholder: { type: 'string', figma: 'Placeholder', sets: ['placeholder'] }, value: { type: 'string', figma: 'Value', sets: ['value'] }, filled: { type: 'boolean', default: false, figma: 'Filled', axis: true } },
    anatomy: { root: { kind: 'container' }, placeholder: { kind: 'text', parent: 'root', content: 'Search' } }, variants: [{ when: { filled: true }, add: { value: { kind: 'text', parent: 'root', content: 'Ada' } }, remove: ['placeholder'] }] }, { ...HOUSE, textEntry: { placeholder: 'Placeholder', value: 'Value' } }), els = elementsOf(entry), own = propsOf(entry, {});
  ok('a text entry reaches its input and its box: a name either keeps is a clash, and the prop that sets the input\'s own placeholder keeps that name',
    els.length === 2 && els.includes('div') && propsOf({ ...entry, props: { ...entry.props, size: prop('Size') } }, {}).some((x) => x.name === 'sizeOption' && x.clash.on === els[0])
    && ['placeholder', 'value'].every((k) => own.some((x) => x.name === k)) && !own.some((x) => x.renamed), JSON.stringify([els, own.map((x) => x.name)]));
  // where the contract is the source its own name stands, whatever the design calls the prop; where Figma is, the name it was read with
  const said = made({}, { props: { emphasis: { ...prop('Type') }, title: { ...prop('Heading') } } });
  ok('the contract\'s own name stands over Figma\'s for it, and a clash is judged on the name code would write, under either source',
    ['contract', 'figma'].every((source) => propsOf(said, Object.defineProperty({}, 'source', { value: source })).map((x) => x.name).join() === 'emphasis,titleOption'));
  const r = toReact(made({ It: 'button' }), 'it', { naming: CLASS, library: {}, settings: { ...HOUSE, elements: { It: 'button' } } });
  ok('the rename is said in the file with the element and what the name clashes with', /frontend-build: typeOption: Figma's type is HTML's type on <button>, so it is typeOption here/.test(r), (r.match(/frontend-build: typeOption.*/) || [])[0]);
  // (code's own name, kept where Figma's spelling of it makes another id: no clash, so no gap)
  const coded = toReact({ component: 'Go', code: { from: 'code' }, props: { urlText: { type: 'string', default: 'a', figma: 'Url text', code: 'URLText', sets: ['t'] } }, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root' } }, variants: [] }, 'go', { naming: CLASS, library: {} });
  ok('a name code gave is written as code has it, and said as no clash', /^  URLText\?: string;$/m.test(coded) && !/frontend-build: URLText/.test(coded), coded);
}

/* ── one owner of the names a generated function binds (shared/code-names.mjs), 2026-12-22: a prop code named `type` on a
   button, `scale` said twice and a prop called Parts were each a file no parser takes ── */
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'to-markup-names-'));
  let at = 0;
  const node = (js) => { const f = path.join(dir, `n${at++}.mjs`); fs.writeFileSync(f, js); try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); return ''; } catch (e) { return String(e.stderr).split('\n').filter((l) => /Error/.test(l)).join(); } };
  // (React's file holds JSX, which Node does not read: its function's own arguments, where a name is bound)
  const args = (tsx) => (/^export function \w+\((\{.*\}): \w+Props\) \{$/m.exec(tsx) || [])[1];
  const signature = (tsx) => { try { new Function(`"use strict"; return async (${args(tsx)}) => {};`); return ''; } catch (e) { return e.message; } };
  const txt = (figma, more = {}) => ({ type: 'string', default: 'x', figma, ...more }), pick = (figma, more = {}) => ({ type: 'enum', values: ['a', 'b'], default: 'a', figma, ...more });
  const it = (props, { element = null, coded = false } = {}) => PROJECTS.recordSettings({ component: 'It', ...(coded && { code: { from: 'code', governed: false } }), props, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: 'x' } }, variants: [] }, { ...HOUSE, elements: element ? { It: element } : {} });
  const under = (c) => ({ library: {}, settings: { ...HOUSE, elements: c[Symbol.for('toolkit.librarySettings')].elements } });
  const el = (c) => toElement(c, 'it', { naming: ELEMENT, ...under(c) }), re = (c) => toReact(c, 'it', { naming: CLASS, ...under(c) }), ph = (c) => toSnippet(c, 'it', { naming: KIRBY, ...under(c) });
  const wrong = (c) => [node(el(c)), signature(re(c))].filter(Boolean).join(' | ');
  const typed = it({ kind: pick('Type', { code: 'type' }) }, { element: 'button', coded: true });
  ok('a prop code named type on a button is bound once, under its own name, and the button\'s own type is written button', !wrong(typed) && /^  type\?: /m.test(re(typed)) && /type="button"/.test(re(typed)) && /"data-kind": type, type: "button"|type: "button"/.test(el(typed)) && /frontend-build: type: /.test(re(typed)), wrong(typed) || re(typed));
  const cls = it({ look: txt('Look', { code: 'className', sets: ['t'] }), css: txt('Css', { code: 'style' }), press: { type: 'event', code: 'onClick' } }, { element: 'button', coded: true });
  ok('…and one named className, style or onClick is too', !wrong(cls), wrong(cls));
  const two = it({ size: pick('Size', { code: 'scale' }), scale: pick('Scale') }, { element: 'button', coded: true }), gap = unsaidOf(two).filter((u) => u.kind === 'one-name');
  ok('two props one name in code would answer to: the one code gave it keeps it, the other is no argument, a gap naming both, never renamed and never thrown', !wrong(two) && gap.length === 1 && gap[0].at === 'props.scale' && /Scale/.test(gap[0].why) && /Size/.test(gap[0].why) && propsOf(two, {}).map((x) => `${x.key}:${x.name}`).join() === 'size:scale' && !/scaleOption/.test(el(two)), wrong(two) || JSON.stringify(gap));
  const parts = it({ parts: txt('Parts', { sets: ['t'] }) });
  ok('a prop called Parts keeps its name to its caller, beside what a holder sets inside', !wrong(parts) && /\{ parts: parts_ = "x", /.test(el(parts)), wrong(parts));
  const misspelt = it({ type: pick('Type'), title: txt('Title', { sets: ['t'] }) }, { element: 'buton' });
  ok('an element the settings misspell stops nothing: its props are read and it is said by name', (() => { try { return propsOf(misspelt, {}).some((x) => x.name === 'titleOption') && unsaidOf(misspelt).some((u) => u.kind === 'no-element' && /<buton>/.test(u.why)) && /<buton>/.test(re(misspelt)); } catch (e) { return false; } })());
  // every name the owner says a generated file binds or takes, as a prop code gave and as one Figma gave, in every shape a
  // component has (a box, a button, a busy one, a text entry, a group named by its title), beside the names one step from it
  const php = spawnSync('php', ['-v']).status === 0;
  const TEXTS = { placeholder: 'Placeholder', value: 'Value' };
  const frame = { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: 'x' } };
  const shapesOf = {
    box: { el: {}, anatomy: frame }, button: { el: { It: 'button' }, anatomy: frame }, group: { el: { It: 'optgroup' }, anatomy: frame }, icon: { el: { It: 'button' }, anatomy: { root: frame.root } },
    busy: { el: { It: 'button' }, anatomy: frame, props: { state: { type: 'enum', role: 'interaction', values: ['Rest', 'Loading'], pointer: [], default: 'Rest', figma: 'State' } } },
    entry: { el: {}, anatomy: { root: frame.root, placeholder: { kind: 'text', parent: 'root', content: 'Search' } }, props: { filled: { type: 'boolean', default: false, figma: 'Filled' }, placeholder: { type: 'string', default: 'Search', figma: 'Placeholder', sets: ['placeholder'] }, value: { type: 'string', default: 'Ada', figma: 'Value', sets: ['value'] } }, variants: [{ when: { filled: true }, add: { value: { kind: 'text', parent: 'root', content: 'Ada' } }, remove: ['placeholder'] }] },
  };
  const shapeOf = (sh, props, coded) => { const x = shapesOf[sh]; return PROJECTS.recordSettings({ component: 'It', ...(coded && { code: { from: 'code', governed: false } }), props: { ...props, ...(x.props || {}) }, anatomy: x.anatomy, variants: x.variants || [] }, { ...HOUSE, elements: x.el, textEntry: TEXTS }); };
  const setOf = (sh) => ({ library: {}, settings: { ...HOUSE, elements: shapesOf[sh].el, textEntry: TEXTS } });
  const kinds = { enum: { type: 'enum', values: ['a', 'b'], default: 'a' }, string: { type: 'string', default: 'x' }, event: { type: 'event' }, slot: { type: 'slot' } };
  const FW = FRAMEWORK_NAMES;
  const names = (lang) => [...new Set([...lang.bound, ...lang.args, ...lang.kept, ...lang.own, ...FW[lang.framework].reserved, 'It', 'renderIt', 'default', '_press', '$x', 'label'])];
  const bad = [], js = [], phps = [];
  for (const [lang, L] of [['JavaScript', JS], ['PHP', PHP]]) for (const name of names(L)) for (const sh of Object.keys(shapesOf)) for (const coded of [true, false]) for (const [kind, k] of Object.entries(kinds)) {
    // (its neighbours: the same name with the underscore an alias takes, before and after)
    const props = Object.fromEntries([name, `${name}_`, `_${name}`].map((n, i) => [coded ? `p${i}` : n, { ...k, figma: n, ...(coded && { code: n }) }])); props.press = { type: 'event', figma: 'Press' };
    const c = shapeOf(sh, props, coded), more = setOf(sh), at = `${lang} ${name} ${sh} ${kind} ${coded ? 'code' : 'Figma'}`;
    try {
      const kept = argsOf(c, {}, L, more.settings), said = unsaidOf(c, {}, L, more.settings);
      if (coded && kept.props.some((x) => x.coded && x.name !== x.p.code)) bad.push(`${at}: renamed`);
      if (kept.left.some((x) => !said.some((u) => u.at === `props.${x.key}`))) bad.push(`${at}: left out unsaid`);
      if (L === PHP) phps.push([at, toSnippet(c, 'it', { naming: KIRBY, ...more })]);
      else { js.push([at, toElement(c, 'it', { naming: ELEMENT, ...more })]); const w = signature(toReact(c, 'it', { naming: CLASS, ...more })); if (w) bad.push(`${at}: React ${w}`); }
    } catch (e) { bad.push(`${at}: ${e.message}`); }
  }
  // (all in one file each language, every module a function of its own, so one parser run reads them; a red one is then named)
  const whole = (src) => `{\n${src.replace(/^import .*$/gm, '').replace(/^export /gm, '')}\n}`;
  if (node(js.map(([, x]) => whole(x)).join('\n'))) bad.push(...js.map(([at, x]) => [at, node(whole(x))]).filter(([, w]) => w).slice(0, 3).map((x) => x.join(': ')));
  if (php) { const lint = (x) => { const f = path.join(dir, `p${at++}.php`); fs.writeFileSync(f, x); const r = spawnSync('php', ['-l', f], { encoding: 'utf8' }); return r.status === 0 ? '' : r.stdout; }; if (lint(phps.map(([, x]) => x).join('\n'))) bad.push(...phps.map(([at, x]) => [at, lint(x)]).filter(([, w]) => w).slice(0, 3).map((x) => x.join(': '))); }
  ok(`a prop of every name a generated file binds, in every shape, is a file its language parses (${js.length} modules and as many React ones, ${phps.length} snippets), one from code never renamed, one left out always said`, js.length > 500 && phps.length > 300 && !bad.length, bad.slice(0, 6).join('\n'));
  // …and the owner holds every one: what the generated files import, declare or take is in it
  const loose = [];
  for (const sh of Object.keys(shapesOf)) {
    const c = shapeOf(sh, {}, false), more = setOf(sh), asked = callerNamesOf(c, {}).map((x) => x.name), mine = new Set([...propsOf(c, {}, JS, more.settings).map((x) => x.name), ...asked]), files = [toElement(c, 'it', { naming: ELEMENT, ...more }), toReact(c, 'it', { naming: CLASS, ...more })];
    const taken = files.flatMap((f) => [...[...f.matchAll(/^import \{ (.*?) \}/gm), ...f.matchAll(/^export function \w+\(\{ (.*?) \}/gm)].flatMap((m) => m[1].split(', ').map((x) => x.replace(/^\.\.\.| =.*$/g, ''))), ...[...f.matchAll(/^\s*(?:export )?const (\w+)/gm)].map((m) => m[1]), ...[...f.matchAll(/\b(\w+) = \{\}/g)].map((m) => m[1])]);
    loose.push(...taken.filter((x) => !JS.bound.has(x) && !JS.args.has(x) && !mine.has(x)).map((x) => `${sh} ${x}`));
    const own = new Set([...propsOf(c, {}, PHP, more.settings).map((x) => x.name), ...asked]), body = toSnippet(c, 'it', { naming: KIRBY, ...more }).replace(/\/\*[\s\S]*?\*\//g, '');
    loose.push(...[...body.matchAll(/\$(\w+)/g)].map((m) => m[1]).filter((x) => !PHP.bound.has(x) && !PHP.args.has(x) && !PHP.kept.has(x) && !own.has(x)).map((x) => `${sh} $${x}`));
  }
  ok('every name a generated file imports, declares or takes for itself is one the owner holds', !loose.length, [...new Set(loose)].join());
  fs.rmSync(dir, { recursive: true, force: true });
}

/* ── a contract written to break it: words that are code, a text entry ── */
const EVIL = '</span>{boom}${x}`<img src=x onerror="window.__xss=1">\'"';
const evil = { component: 'Quote\'s "Field"', props: {
  placeholder: { type: 'string', default: EVIL, figma: 'Placeholder', sets: ['field/placeholder'] },
  value: { type: 'string', default: 'Ada', figma: 'Value', sets: ['field/value'] },
  filled: { type: 'boolean', default: false, figma: 'Filled' },
  disabled: { type: 'boolean', default: false, figma: 'Disabled', axis: true },
  role: { type: 'enum', values: ['plain', 'boxed'], default: 'plain', figma: 'Role', axis: true },
}, anatomy: {
  root: { kind: 'container', layout: { direction: 'column', gap: 4 } },
  field: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', gap: 4 }, border: { color: 'Color/Border/default', width: 1 } },
  'field/placeholder': { kind: 'text', parent: 'field', order: 0, content: EVIL, color: 'Color/Text/secondary', typography: 'Body/md' },
  note: { kind: 'text', parent: 'root', order: 1, content: EVIL },
}, variants: [{ when: { filled: true }, add: { 'field/value': { kind: 'text', parent: 'field', order: 0, content: 'Ada', color: 'Color/Text/primary', typography: 'Body/md' } }, remove: ['field/placeholder'] }] };
PROJECTS.recordSettings(evil, { ...HOUSE, textEntry: { placeholder: 'Placeholder', value: 'Value' } });
const field = toReact(evil, 'quotes-field', { naming: CLASS, library: {} });
// covers markup: text-input
// covers kb: code-a11y.aria-the-first-rule-and-when-it-is.1
ok('a text entry is one input that takes the rest of the props and the ref; the root keeps the class and style', /export type QuoteSFieldProps = Own & Omit<ComponentPropsWithRef<"input">, keyof Own>;/.test(field) && /<input \{\.\.\.rest\} className="ds-quotes-field__input" placeholder=\{placeholder\}/.test(field) && /<div className=\{cx\("ds-quotes-field", className\)\} style=\{style\}/.test(field));
// covers markup: text-input
ok('its has-a-value is the input\'s own, never a prop; its Value the input\'s value, never a default', !/filled/.test(field.split('export function')[1]) && !/value =/.test(field) && !/value\?:/.test(field));
ok('words from the design reach the code only as string literals, whatever they hold', field.includes(`{${JSON.stringify(EVIL)}}`) && !field.includes('{boom}}') && !/`<img/.test(field.split('\n').filter((l) => !l.includes('@default')).join('\n').replace(/"(?:[^"\\]|\\.)*"/g, '""')));
const fieldStories = toStories(evil, 'quotes-field', 'react', {});
ok('a component name with quotes is a string literal in its story\'s title', fieldStories.includes(`title: ${JSON.stringify('Design system/Quote\'s "Field"')}`));
const fieldParity = toParity(evil, 'quotes-field', { naming: CLASS, framework: 'react' });
ok('its mapping fills the input to draw has-a-value, and maps both texts to the input the sheet styles', JSON.stringify(fieldParity.axes.Filled) === JSON.stringify({ True: { defaultValue: 'Ada' }, False: {} }) && fieldParity.layers['Field > Placeholder'] === '.ds-quotes-field > .ds-quotes-field__field > .ds-quotes-field__input');
const sheet = toCss(evil, 'quotes-field', { naming: CLASS });
ok('and to-code styles that input and its placeholder by the same selectors: the hooks are one', sheet.includes(`${fieldParity.layers['Field > Value']} {`) && sheet.includes(`${fieldParity.layers['Field > Value']}::placeholder {`));

/* A text entry's element is what the settings say it is (components.elements), inside the box the design draws: an input or
   a textarea; unsaid, an input, said so. What no source states (its type, its label), and a text entry the settings name
   that the design draws otherwise, are said, never guessed (report 49787edb). */
{ const entry = (x = {}, more = {}) => PROJECTS.recordSettings({ ...structuredClone(evil), component: 'Notes', ...more }, { ...HOUSE, textEntry: { placeholder: 'Placeholder', value: 'Value' }, ...x });
  const area = entry({ elements: { Notes: 'textarea' } }), line = entry({ elements: { Notes: 'input' } }), unsaid = entry();
  const react = (c) => toReact(c, 'notes', { naming: CLASS, library: {} }), wc = (c) => toElement(c, 'notes', { naming: ELEMENT, library: {} }), php = (c) => toSnippet(c, 'notes', { naming: ELEMENT, library: {} });
  ok('a text entry the settings say is a textarea is one, in the box the design draws, with the rest of the props; the root stays a box',
    /ComponentPropsWithRef<"textarea">/.test(react(area)) && /<div className=\{cx\("ds-notes"/.test(react(area)) && /<textarea \{\.\.\.rest\} className="ds-notes__input" placeholder=\{placeholder\}[^>]*><\/textarea>/.test(react(area)) && !/<input/.test(uncommented(react(area))), react(area));
  ok('…as a web component, its value its text there too', /h\("textarea", \{ \.\.\.rest,[^\n]* value: null[^\n]*\},\s*rest\.value\)/.test(wc(area)) && !/h\("input"/.test(wc(area)), wc(area));
  ok('…and as a snippet, its value its text, as a textarea has no value attribute', /<textarea data-part="input"[^\n]*<\?= \$restAttrs \?>><\?= esc\(\$value\) \?><\/textarea>/.test(uncommented(php(area))) && !/ value="/.test(php(area)), php(area));
  ok('one the settings say is an input is that input in its box, the root never one', uncommented(react(line)) === uncommented(react(unsaid)) && uncommented(wc(line)) === uncommented(wc(unsaid)) && /<div className=\{cx\("ds-notes"/.test(react(line)), react(line));
  const rules = (c) => toCss(c, 'notes', { naming: ELEMENT }).replace(/\/\*[\s\S]*?\*\//g, '');
  ok('and the sheet reaches either by the same hooks', rules(area) === rules(unsaid) && rules(line) === rules(unsaid) && /data-part="?input"?\]::placeholder/.test(rules(area)), rules(area));
  ok('what no source states of it is said: its element where the settings say none, its type and its label', /components\.elements does not say whether it is an input or a textarea; its type [^\n]* and its label are stated by no source/.test(react(unsaid)) && /components\.elements says a <textarea>; its label is stated by no source/.test(react(area)), react(unsaid));
  // (one layer holding either text, by a state: no layer is stated to be the entry)
  const shared = (x) => entry(x, { props: { ...evil.props, placeholder: { ...evil.props.placeholder, sets: ['field/placeholder', 'note'] }, value: { ...evil.props.value, sets: ['field/placeholder', 'note'] } } });
  ok('a text entry the settings name that the design draws otherwise is drawn as its texts, and said', !/<input/.test(uncommented(react(shared()))) && /variants\.textEntry names Placeholder and Value, and the design draws them otherwise than as two texts one boolean swaps/.test(react(shared())), react(shared()));
  ok('…and where the settings say an input or a textarea of it, what becomes of its texts there is said as it is', /which layer the entry is: the settings name an <input>, which shows nothing inside it, so its texts are not drawn/.test(react(shared({ elements: { Notes: 'input' } }))) && /which layer the entry is: the settings name a <textarea>, and what the design draws is put inside it/.test(react(shared({ elements: { Notes: 'textarea' } }))));
  const { value: _, filled: __, ...others } = evil.props, alone = (x) => react(entry(x, { props: others, variants: [] }));
  ok('one drawn with its Placeholder and no Value is said by the element the settings say', /no Value text: its <textarea>, and its text the textarea's ::placeholder/.test(alone({ elements: { Notes: 'textarea' } })) && /no Value text: its <input>[^\n]*; drawn as its texts/.test(alone()));
}

/* ── a variant that places a sibling of its own set (a wide screen holding a narrow one) calls its own function ── */
{
  const screen = { contract: 1, component: 'Screen', props: { size: { type: 'enum', values: ['wide', 'narrow'], default: 'wide', figma: 'Size' } },
    anatomy: { root: { kind: 'container' }, inner: { kind: 'instance', parent: 'root', component: 'Screen', with: { Size: 'narrow' } } },
    variants: [{ when: { size: 'narrow' }, remove: ['inner'] }] };
  const js = toElement(screen, 'screen', { naming: ELEMENT, library: { Screen: { ...screen, folder: 'screen' } } });
  ok('a component placing a sibling of its own set does not import itself', !/import \{ renderScreen \}/.test(js) && /export function renderScreen\(/.test(js) && /placed\(parts\["[^"]*"\], renderScreen, \{ size: "narrow"/.test(js));
  const tsx = toReact(screen, 'screen', { naming: CLASS, library: { Screen: { ...screen, folder: 'screen' } } });
  ok('…nor in React, where the import would be a second Screen', !/import \{ Screen \}/.test(tsx) && /<Screen [^>]*size="narrow" \/>/.test(tsx), tsx);
}

/* ── a variable mode under the name of a prop: an element holds an attribute once, the prop's ── */
{
  const page = (modes) => ({ component: 'Page', props: { width: { type: 'enum', values: ['wide', 'narrow'], default: 'wide', figma: 'Width' } }, anatomy: { root: { kind: 'container', modes: { width: modes[0] } } }, variants: [{ when: { width: 'narrow' }, set: { 'root.modes': { width: modes[1] } } }] });
  const drawn = (c) => [toReact(c, 'page', { naming: CLASS, library: { Page: c } }), toElement(c, 'page', { naming: ELEMENT, library: { Page: c } }), toSnippet(c, 'page', { naming: ELEMENT, library: { Page: c } })];
  const once = (xs) => xs.every((x) => (x.replace(/\/\*[\s\S]*?\*\//g, '').match(/data-width['"]?(?:=| =>|:)/g) || []).length === 1), apart = drawn(page(['w-1200', 'w-320'])), same = drawn(page(['wide', 'narrow']));
  ok('a mode under a prop\'s own attribute is written once, the prop\'s value, and the mode said', once(apart) && apart.every((x) => /its width mode: data-width holds its width prop's value/.test(x)), apart.join('\n'));
  ok('…and nothing is said where the mode is that value', once(same) && same.every((x) => !/its width mode/.test(x)), same.join('\n'));
}

/* ── what a component puts in a placed component's slot (a menu's items) ── */
{
  const item = { contract: 1, component: 'Item', props: { label: { type: 'string', default: 'Item', figma: 'Label', sets: ['text'] } }, anatomy: { root: { kind: 'container' }, text: { kind: 'text', parent: 'root', content: '{label}' } }, variants: [] };
  const menu = { contract: 1, component: 'Menu', props: { items: { type: 'slot', figma: 'Items' } }, anatomy: { root: { kind: 'container' }, list: { kind: 'slot', parent: 'root', content: '{items}' } }, variants: [] };
  const bar = { contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, menu: { kind: 'instance', parent: 'root', component: 'Menu', with: {} }, 'menu/list': { kind: 'slot', parent: 'menu', content: '{items}' }, 'menu/list/item': { kind: 'instance', parent: 'menu/list', component: 'Item', with: { Label: 'One' }, order: 0 }, 'menu/list/item_2': { kind: 'instance', parent: 'menu/list', component: 'Item', with: { Label: 'Two' }, order: 1 } }, variants: [] };
  const lib = { Item: { ...item, folder: 'item' }, Menu: { ...menu, folder: 'menu' }, Bar: { ...bar, folder: 'bar' } };
  const el = toElement(bar, 'bar', { naming: ELEMENT, library: lib });
  ok('what a component puts in a placed component\'s slot is that slot\'s content, each its own component', /placed\(parts\["[^"]*"\], renderMenu, \{[^}]*items: \[placed\(parts\["[^"]*"\], renderItem, \{ label: "One" \}[^\]]*placed\(parts\["[^"]*"\], renderItem, \{ label: "Two" \}/.test(el) && /import \{ renderItem \}/.test(el));
  ok('and in React, the slot prop holds them', /<Menu[^>]*items=\{<>[\s\S]*<Item[^>]*label="One"[\s\S]*<\/>\}/.test(toReact(bar, 'bar', { naming: CLASS, library: lib })));
  const grouped = { ...bar, props: { big: { type: 'boolean', default: false, axis: true, figma: 'Big' } }, anatomy: { ...bar.anatomy, 'menu/list/group': { kind: 'container', parent: 'menu/list', order: 2 }, 'menu/list/group/item': { kind: 'instance', parent: 'menu/list/group', component: 'Item', with: { Label: 'Three' } } },
    variants: [{ when: { big: true }, add: {} }] };
  const g = toElement(grouped, 'bar', { naming: ELEMENT, library: lib });
  ok('a box it puts there keeps what it holds', /h\("div", \{ "data-part": "group" \},\s*placed\(parts\["[^"]*"\], renderItem, \{ label: "Three" \}/.test(g) && toParity(grouped, 'bar', { naming: ELEMENT, library: lib, framework: 'web-components' }).layers['Menu > List > Group > Item'] === 'ds-bar > [data-part="menu"] > [data-part="list"] > [data-part="group"] > [data-part="menu-list-group-item"]');
  // (a layer a variant adds inside a placed instance, where no prop of it exposes one, under a path another variant draws
  // in that instance detached, a frame of its own: read at the instance's own hook too, never only at the frame's, which
  // matches nothing where the instance is placed, so the added layer read as absent)
  { const base = { contract: 1, component: 'Base', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'A' } }, variants: [] };
    const outer = { contract: 1, component: 'Outer', props: { state: { type: 'enum', values: ['rest', 'open', 'fixed'], default: 'rest', figma: 'State' } },
      anatomy: { root: { kind: 'container' }, base: { kind: 'instance', parent: 'root', component: 'Base', with: {} }, 'base/label': { kind: 'text', parent: 'base', content: 'A' } },
      variants: [{ when: { state: 'open' }, add: { 'base/box': { kind: 'container', parent: 'base' }, 'base/box/ring': { kind: 'graphic', parent: 'base/box', fill: '#000' } } },
        { when: { state: 'fixed' }, set: { 'base.kind': 'container', 'base.component': null, 'base.with': null } }] };
    const L = toParity(outer, 'outer', { naming: ELEMENT, library: { Base: { ...base, folder: 'base' }, Outer: { ...outer, folder: 'outer' } }, framework: 'web-components' }).layers;
    ok('a layer added inside a placed instance, under a path a variant detaching it also draws, is read at the instance too',
      L['Base > Box'] === 'ds-outer:is([state="fixed"]) > [data-part="base"] > [data-part="box"], ds-outer > [data-part="base"] > [data-part="box"]'
      && L['Base > Box > Ring'] === 'ds-outer:is([state="fixed"]) > [data-part="base"] > [data-part="box"] > [data-part="ring"], ds-outer > [data-part="base"] > [data-part="box"] > [data-part="ring"]', JSON.stringify(L)); }
  // (a layer added inside a placed instance is laid out in that instance's flow, its main's root's: a column there, a fill
  // width stretches across it, never the flex share along a row the holder's record of the instance does not say)
  { const col = { contract: 1, component: 'Col', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 } }, label: { kind: 'text', parent: 'root', content: 'A' } }, variants: [] };
    const holder = { contract: 1, component: 'Holder', props: {}, anatomy: { root: { kind: 'container' }, col: { kind: 'instance', parent: 'root', component: 'Col', with: {} }, 'col/strip': { kind: 'container', parent: 'col', width: 'fill', height: 4, order: 1 } }, variants: [] };
    const el = toElement(holder, 'holder', { naming: ELEMENT, library: { Col: { ...col, folder: 'col' }, Holder: { ...holder, folder: 'holder' } } }), strip = (/"data-part": "strip", "style": "([^"]*)"/.exec(el) || [])[1] || '';
    ok('a layer added inside a placed instance is laid out in its main\'s flow, a column\'s fill width a stretch', strip && !/flex: 1 1 0/.test(strip) && /block-size: 0\.25rem/.test(strip), strip || el); }
  // (and a placed component added there keeps its own place, as the sheet writes a placed instance's: out of the flow at
  // its insets, never laid in the flow at its component's size)
  { const menu = { contract: 1, component: 'Menu', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
    const box = { contract: 1, component: 'Box', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 } } }, variants: [] };
    const holder = { contract: 1, component: 'Holder', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Box', with: {} }, 'box/menu': { kind: 'instance', parent: 'box', component: 'Menu', position: 'absolute', absolute: { x: 0, y: 4, end: 0 }, constraints: { horizontal: 'stretch', vertical: 'min' }, order: 0 } }, variants: [] };
    const el = toElement(holder, 'holder', { naming: ELEMENT, library: { Menu: { ...menu, folder: 'menu' }, Box: { ...box, folder: 'box' }, Holder: { ...holder, folder: 'holder' } } }), at = (/renderMenu\(\{\s*\}, (\{[^}]*\})/.exec(el) || [])[1] || '';
    ok('a placed component added inside a placed instance keeps its own place there', /"style": "[^"]*position: absolute/.test(at) && /inset-block-start: 0\.25rem/.test(at), at || el); }
  const titled = { contract: 1, component: 'Panel', props: { title: { type: 'slot', figma: 'Title' } }, anatomy: { root: { kind: 'container' }, head: { kind: 'slot', parent: 'root', content: '{title}' } }, variants: [] };
  ok('a slot is marked by its contract name, whatever its name in code', /"data-slot": "title"/.test(toElement(titled, 'panel', { naming: ELEMENT, library: {} })));
  // what the design holds in a slot is its fallback, drawn while the caller passes nothing (a <slot>'s own content), each
  // part under its own conditions and words, and mapped by its own selector, so the self leg reads it back
  { const held = { ...titled, props: { body: { type: 'slot', figma: 'Body' }, heading: { type: 'string', default: 'Heading', figma: 'Heading', sets: ['head/words'] }, more: { type: 'boolean', default: false, figma: 'More' } },
      anatomy: { ...titled.anatomy, head: { kind: 'slot', parent: 'root', content: '{body}' }, 'head/words': { kind: 'text', parent: 'head', order: 0, content: '{heading}' } },
      variants: [{ when: { more: true }, add: { 'head/extra': { kind: 'text', parent: 'head', order: 1, content: 'Extra' } } }] };
    const el = toElement(held, 'panel', { naming: ELEMENT, library: {} }), re = toReact(held, 'panel', { naming: CLASS, library: {} }), kb = toSnippet(held, 'panel', { naming: KIRBY, library: {} });
    ok('a slot\'s sample is drawn while the caller passes nothing', /body,\s*\(body == null\) && h\("span", \{ "data-part": "words" \},\s*heading\)/.test(el) && /\(body == null && \(more\)\) && h\("span", \{ "data-part": "extra" \}/.test(el), el);
    ok('in React and a snippet too', /\{body == null && \(\s*<span className="ds-panel__words">\{heading\}<\/span>/.test(re) && /<\?php if \(\$slots->body\(\) == null\): \?>/.test(kb), re);
    ok('the sample is mapped by its own selector, never skipped', toParity(held, 'panel', { naming: ELEMENT, library: {}, framework: 'web-components' }).layers['Body > Words'] === 'ds-panel > [data-part="head"] > [data-part="words"]');
    ok('a slot holding a sample says so to its reader', propsOf(held, {}).find((x) => x.key === 'body').sample === true && !propsOf(titled, {}).find((x) => x.key === 'title').sample); }
  // a variant that draws the slot elsewhere (a dialog's content moved to the root when immersive): that part shows the slot too
  { const moved = { ...titled, props: { ...titled.props, wide: { type: 'boolean', default: false, axis: true, figma: 'Wide' } }, anatomy: { ...titled.anatomy, box: { kind: 'container', parent: 'root' }, 'box/head': { kind: 'slot', parent: 'box', content: '{title}' } },
      variants: [{ when: { wide: true }, add: { head: { kind: 'slot', parent: 'root', content: '{title}' } }, remove: ['box/head'] }] };
    delete moved.anatomy.head;
    const m = toElement(moved, 'panel', { naming: ELEMENT, library: {} });
    ok('a slot a variant draws in another place is a slot there too, marked by the same name', (m.match(/"data-slot": "title"/g) || []).length === 2);
    // drawn beside the first, not in its place, it is not the slot a second time
    const beside = { ...moved, variants: [{ when: { wide: true }, add: { head: { kind: 'slot', parent: 'root', content: '{title}' } } }] };
    // a swap of a drawing whose main takes no props: taken by name, as an icon, not as a slot that loses its default
    { const es = { contract: 1, component: 'Empty', props: { graphic: { type: 'instance', figma: 'Graphic', swaps: ['art'] } }, anatomy: { root: { kind: 'container' }, art: { kind: 'instance', parent: 'root', component: 'Graphic/ghost', width: 120, height: 120 } }, variants: [] };
      const lib = { 'Graphic/ghost': { contract: 1, component: 'Graphic/ghost', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] } };
      const out = toElement(es, 'empty', { naming: ELEMENT, library: lib });
      ok('a swap of a drawing with no props of its own is taken by name, its default drawn', /graphic = "Graphic\/ghost"/.test(out) && /"data-icon": graphic/.test(out) && !/data-slot/.test(out));
      const worded = { 'Graphic/ghost': { ...lib['Graphic/ghost'], anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root' } } } };
      // (its name no default of the prop: the design's instance drawn where nothing is passed; a name passed still marks
      // the component it names, as any placed swap given one does)
      const placedOut = toElement(es, 'empty', { naming: ELEMENT, library: worded });
      ok('a component with no props but words of its own is no drawing: placed by the caller', !/graphic = "Graphic\/ghost"/.test(placedOut) && /\(graphic == null\) && /.test(placedOut), placedOut); }
    ok('a second part beside the slot\'s own is not the slot again', (toElement(beside, 'panel', { naming: ELEMENT, library: {} }).match(/"data-slot": "title"/g) || []).length === 1); }
  ok('the mapping reads them under that slot', toParity(bar, 'bar', { naming: ELEMENT, library: lib, framework: 'web-components' }).layers['Menu > List > Item'] === 'ds-bar > [data-part="menu"] > [data-part="list"] > [data-part="item"]');
}

// an instance of a component the library does not hold, though its name says button, is drawn as a mark: the mapping
// reads that mark, never a <button> inside it the markup does not draw; one the library holds is reached through its
// control, as its own sheet draws it
{ const save = { contract: 1, component: 'Save button', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container' },
    action: { kind: 'instance', parent: 'root', component: 'Reply button', order: 0 }, save: { kind: 'instance', parent: 'root', component: 'Save button', order: 1 } }, variants: [] };
  const lib = { 'Save button': PROJECTS.recordSettings({ ...save, folder: 'save-button' }, { ...HOUSE, elements: { 'Save button': 'button' } }), Card: { ...card, folder: 'card' } };
  const m = toParity(card, 'card', { naming: ELEMENT, library: lib, framework: 'web-components' }), out = toElement(card, 'card', { naming: ELEMENT, library: lib });
  ok('a part placing a component the library does not hold is mapped to the mark the markup draws; one it holds through its control',
    /"data-part": "action"[^)]*"data-icon"/.test(out) && m.layers.Action === 'ds-card > [data-part="action"]' && m.layers.Save === 'ds-card > [data-part="save"] > button');
  // with no library given, the markup draws every placed instance as a mark, so the mapping reaches none through a button
  const bare = toParity(card, 'card', { naming: ELEMENT, framework: 'web-components' }), bareOut = toElement(card, 'card', { naming: ELEMENT, library: {} });
  ok('with no library, every placed instance is a mark, in the markup and the mapping alike',
    /"data-part": "save"[^)]*"data-icon"/.test(bareOut) && bare.layers.Action === 'ds-card > [data-part="action"]' && bare.layers.Save === 'ds-card > [data-part="save"]'); }
// a placed component this one draws in its own slot's sample (a card's avatar), its insides listed: each read under
// that instance by its component's own part names, as one placed outside a slot is; one placed in a placed component's
// slot stays its fill's
{ const avatar = { contract: 1, component: 'Avatar', props: {}, anatomy: { root: { kind: 'container' }, disc: { kind: 'graphic', parent: 'root', order: 0 } }, variants: [] };
  const card = { contract: 1, component: 'Card', props: { content: { type: 'slot', figma: 'Content' } }, anatomy: { root: { kind: 'container' },
    content: { kind: 'slot', parent: 'root', order: 0, content: '{content}' }, 'content/row': { kind: 'container', parent: 'content', order: 0 },
    'content/row/avatar': { kind: 'instance', parent: 'content/row', component: 'Avatar', order: 0 }, 'content/row/avatar/disc': { kind: 'graphic', parent: 'content/row/avatar', order: 0 } }, variants: [] };
  const lib = { Avatar: { ...avatar, folder: 'avatar' }, Card: { ...card, folder: 'card' } };
  const m = toParity(card, 'card', { naming: ELEMENT, library: lib, framework: 'web-components' }).layers;
  ok('a part inside a placed component in a slot\'s sample is mapped under that instance by its own name, never skipped',
    m['Content > Row > Avatar > Disc'] === 'ds-card > [data-part="content"] > [data-part="row"] > [data-part="avatar"] > [data-part="disc"]', JSON.stringify(m));
  // (a slot a placed instance holds is that one's: what sits in it is its fill, never this one's sample)
  const list = { contract: 1, component: 'List', props: { items: { type: 'slot', figma: 'Items' } }, anatomy: { root: { kind: 'container' }, items: { kind: 'slot', parent: 'root', order: 0, content: '{items}' } }, variants: [] };
  const page = { contract: 1, component: 'Page', props: {}, anatomy: { root: { kind: 'container' }, list: { kind: 'instance', parent: 'root', component: 'List', order: 0 },
    'list/items': { kind: 'slot', parent: 'list', order: 0 }, 'list/items/avatar': { kind: 'instance', parent: 'list/items', component: 'Avatar', order: 0 }, 'list/items/avatar/disc': { kind: 'graphic', parent: 'list/items/avatar', order: 0 } }, variants: [] };
  const lib2 = { Avatar: lib.Avatar, List: { ...list, folder: 'list' }, Page: { ...page, folder: 'page' } };
  ok('…never one inside a placed component a placed instance\'s slot holds: that stays its fill\'s',
    sampleSelector(page, namer('page', ELEMENT), 'list/items/avatar/disc', (n) => lib2[n] || null, lib2) === null && sampleSelector(card, namer('card', ELEMENT), 'content/row/avatar/disc', (n) => lib[n] || null, lib) !== null);
  // (and an override the design keeps there, the sample being this component's own drawing, is written on that part as
  // it is mapped: a rail's items, an icon clipped in its nav item, read back where the sheet said nothing, 2026-11-29;
  // never one in a placed instance's slot, its fill's)
  const clip = (c, id) => ({ ...c, anatomy: { ...c.anatomy, [id]: { ...c.anatomy[id], overflow: 'hidden' } } });
  const cardCss = toCss(clip(card, 'content/row/avatar/disc'), 'card', { naming: ELEMENT, library: lib });
  const pageCss = toCss(clip(page, 'list/items/avatar/disc'), 'page', { naming: ELEMENT, library: lib2 });
  ok('…and an override the design keeps on such a part is written there; one in a placed instance\'s slot is not',
    /\[data-part="avatar"\] \{\s*--ds-avatar__disc__overflow: var\(--[\w-]+, hidden\);/.test(cardCss) && !/overflow/.test(pageCss), cardCss + pageCss);
  // (and a variant that drops that override goes back to the component's own there, as one outside a slot does)
  const sized = { ...clip(card, 'content/row/avatar/disc'), props: { ...card.props, size: { type: 'enum', values: ['md', 'lg'], default: 'md', figma: 'Size' } }, variants: [{ when: { size: 'lg' }, remove: ['content/row/avatar/disc'] }] };
  const sizedCss = toCss(sized, 'card', { naming: ELEMENT, library: { ...lib, Card: { ...sized, folder: 'card' } } });
  ok('…and a variant that drops it there unsets it, never leaving the base\'s override standing',
    /\[data-size="lg"\]\)[^{]*\[data-part="avatar"\] \{\s*--ds-avatar__disc__overflow: var\(--[\w-]+,\);/.test(sizedCss), sizedCss); }
// whether a placed component is held is one question, asked of the library the markup is given, by the markup and the
// sheet alike: never the sheet's own lookup, which is case-blind and holds no name two contracts share. Two contracts of
// one name (the library keeps one) and two names that differ only in case each read the same on both sides
{ const { byComponentName } = (await import('node:module')).createRequire(import.meta.url)('./derive.cjs');
  const close = (name, k) => PROJECTS.recordSettings({ contract: 1, component: name, figma: { key: k }, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, { ...HOUSE, elements: { [name]: 'button' } });
  const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 } },
    close: { kind: 'instance', parent: 'root', component: 'Close button', order: 0, width: 24 } }, variants: [] };
  const agree = (all) => {
    const library = Object.fromEntries(all.map((x) => [x.component, { ...x, folder: x.component.toLowerCase().replace(/ /g, '-') }]));
    const markup = toElement(card, 'card', { naming: ELEMENT, library }), sheet = toCss(card, 'card', { naming: ELEMENT, mains: byComponentName(all), library });
    const mark = /"data-part": "close"[^)]*"data-icon"/.test(markup), button = /\[data-part="close"\] > button/.test(sheet);
    return /\[data-part="close"\]/.test(sheet) && mark === !button;
  };
  ok('two contracts of one name: the markup and the sheet agree whether it is held', agree([close('Close button', 'a'), close('Close button', 'b'), card]));
  ok('two names one only in case: the markup and the sheet agree whether it is held', agree([close('Close Button', 'a'), close('Close button', 'b'), card])); }
// and every question after it: a part inside a placed component the library holds, overridden there, is styled by the
// selector the mapping names it by, the placed component's own part under the instance, never a holder id of its own
{ const { drawnAll } = await import('./site.mjs');
  const close = (name, k) => ({ contract: 1, component: name, folder: name.toLowerCase().replace(/ /g, '-') + k, figma: { key: k }, props: {},
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', order: 0, content: 'x', color: 'A' } }, variants: [] });
  const card = { contract: 1, component: 'Card', folder: 'card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 } },
    close: { kind: 'instance', parent: 'root', component: 'Close button', order: 0 }, 'close/label': { kind: 'text', parent: 'close', order: 0, content: 'x', color: 'B' } }, variants: [] };
  const button = (x) => PROJECTS.recordSettings(x, { ...HOUSE, elements: { [x.component]: 'button' } });
  const library = { 'Close Button': button(close('Close Button', 'a')), 'Close button': button(close('Close button', 'b')), Card: card };
  const all = drawnAll(library, { dir: null }), d = all.card, sel = d.parts['close/label'];
  // (through the placed component's hook, set on the instance's own element, code-standard rule 5: nothing selects the
  // part from here, and the placed component's own sheet reads the hook at its part)
  ok('a part overridden inside a held placed component: set through that component\'s hook on the instance, which its own sheet reads at the part',
    !!sel && !d.sheet.includes(`${sel} {`) && /ds-card > \[data-part="close"\] \{\s*--ds-close-buttonb__label__color: var\(--[\w-]+, var\(--b\)\);/.test(d.sheet)
    && /ds-close-buttonb > button > \[data-part="label"\] \{[^}]*color: var\(--ds-close-buttonb__label__color, var\(--a\)\);/.test(all['close-buttonb'].sheet), JSON.stringify({ sel, parts: d.parts, sheet: d.sheet, theirs: all['close-buttonb'].sheet })); }
// (report ab361a84: an element whose parent or children HTML does not allow, by the standard's index of elements
// (html-content.json), was written with nothing said: a select holding divs, a tr and a td in a host of their own)
{ const el = { Pick: 'select', Item: 'option', Row: 'tr', Cell: 'td', Press: 'button', Odd: 'tr' }, stated = (name, anatomy) => PROJECTS.recordSettings({ contract: 1, component: name, folder: name.toLowerCase(), props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ...anatomy }, variants: [] }, { ...HOUSE, elements: el });
  const text = { label: { kind: 'text', parent: 'root', order: 0, content: 'One' } }, place = (x) => ({ [x.toLowerCase()]: { kind: 'instance', parent: 'root', order: 0, component: x } });
  const L = { Item: stated('Item', text), Cell: stated('Cell', text), Press: stated('Press', text), Plain: stated('Plain', text) };
  Object.assign(L, { Pick: stated('Pick', place('Item')), Row: stated('Row', place('Cell')), Odd: stated('Odd', place('Plain')) });
  const says = (n) => unsaidOf(L[n], L).filter((u) => u.kind === 'content-model'), at = (n) => says(n).map((u) => u.at).join(), inFile = (n) => says(n).every((u) => toReact(L[n], L[n].folder, { naming: CLASS, library: L }).includes(u.why) && toElement(L[n], L[n].folder, { naming: ELEMENT, library: L }).includes(u.why));
  ok('a <select> placing an <option>, which the markup draws as a div in its role, is said: no option of the select', at('Pick') === 'item' && /<option>/.test(says('Pick')[0].why) && inFile('Pick'), JSON.stringify(says('Pick')));
  ok('…a <tr> and a <td> are said to stand only in the parents the standard names, and a <tr> placing a <td> is not said of the <td>', at('Row') === 'root' && /only in <table>, <tbody>, <tfoot>, <thead>/.test(says('Row')[0].why) && at('Cell') === 'root' && /only in <tr>/.test(says('Cell')[0].why) && inFile('Row') && inFile('Cell'), JSON.stringify([says('Row'), says('Cell')]));
  ok('…a <tr> placing a component that is no cell is said of that too', at('Odd') === 'root,plain' && /<span>/.test(says('Odd')[1].why), JSON.stringify(says('Odd')));
  ok('…and a button, a box and an option by itself say nothing of it', ['Press', 'Plain', 'Item'].every((n) => !says(n).length), JSON.stringify(['Press', 'Plain', 'Item'].map(says))); }
// a component the library says is an <option>: HTML allows one only in a select, datalist or optgroup, and the markup
// never gives it one (its host, or its caller, holds it), where Chrome draws its own label and none of its children
// (2026-12-17, a select's menu items: text 0 px wide). Drawn as its ARIA equivalent, <div role="option">, its
// selected and disabled states said as aria-selected and aria-disabled (code-standard rules 9 and 62), the sheet
// reaching it by its role
{ const { selectorOf, condition } = await import('./to-code.mjs');
  const item = PROJECTS.recordSettings({ contract: 1, component: 'Menu item', folder: 'menu-item', props: { selected: { type: 'boolean', default: false, figma: 'Selected' }, disabled: { type: 'boolean', default: false, figma: 'Disabled' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', order: 0, content: 'One' } }, variants: [] }, { ...HOUSE, elements: { 'Menu item': 'option' }, checkedAxis: 'Selected' });
  const el = toElement(item, 'menu-item', { naming: ELEMENT }), php = toSnippet(item, 'menu-item', { naming: KIRBY }), r = toReact(item, 'menu-item', { naming: CLASS, stylesheet: '../styles/menu-item.css' });
  ok('an <option> the markup holds outside a select is drawn as <div role="option">, never an <option>', !/<option\b|h\("option"/.test(el + php + r) && /h\("div", \{ \.\.\.rest, role: "option"/.test(el) && /<div role="option"/.test(php) && /<div [^>]*role="option"/.test(r) && /ComponentPropsWithRef<"div">/.test(r), [el, php, r].join('\n'));
  ok('…its selected state aria-selected, its disabled aria-disabled, no button type; selected on the host too, as data-selected, HTML having an attribute of that name (code-standard rule 10)',
    /"aria-selected": selected \? "true" : "false"/.test(el) && /"aria-disabled": \(disabled\) \? 'true' : null/.test(el) && !/\btype\b/.test(el) && /h\("ds-menu-item", \{ \.\.\.host, "data-selected": String\(selected\) \}/.test(el)
    && /aria-selected="<\?= esc\(\$selected \? 'true' : 'false', 'attr'\) \?>"/.test(php) && /\$disabled \? ' aria-disabled="true"' : ''/.test(php) && !/\$type/.test(php)
    && /aria-selected=\{selected \? "true" : "false"\}/.test(r) && /aria-disabled=\{disabled \|\| undefined\}/.test(r) && !/type = "button"/.test(r), [el, php, r].join('\n'));
  const n = namer('menu-item', ELEMENT), dis = condition(item, n, 'disabled', true);
  ok('…and the sheet and the reading reach it by its role, its disabled state by its aria-disabled', selectorOf(item, n, 'label') === 'ds-menu-item > [role="option"] > [data-part="label"]' && dis.includes(':has(> [role="option"][aria-disabled="true"])'), JSON.stringify([selectorOf(item, n, 'label'), dis]));
  // (review of 8023a64c) focusable by script, so its Focus variant's :focus-visible can match, the arrow keys its
  // listbox's script's (APG listbox; knowledge/code/accessibility.md, composite widgets and roving tabindex)
  ok('…focusable by script (tabindex -1), the listbox\'s script owning its arrow keys, said as a gap', /tabindex: "-1"/.test(el) && /tabindex="-1"/.test(php) && /tabIndex=\{-1\}/.test(r) && /arrow keys/.test(el) && /roving tabindex/.test(el), el);
  ok('…a component of that role is no native interactive one in the gallery', /'tier'\s*=> 'Visual'/.test(toGallery(item)), toGallery(item));
  const loose = PROJECTS.recordSettings({ ...item, props: { ...item.props, selected: { type: 'boolean', figma: 'Selected' } } }, { ...HOUSE, elements: { 'Menu item': 'option' }, checkedAxis: 'Selected' });
  const le = toElement(loose, 'menu-item', { naming: ELEMENT }), lr = toReact(loose, 'menu-item', { naming: CLASS, stylesheet: '../styles/menu-item.css' });
  ok('…a Selected with no default says "false" when not given, never "undefined"', /"aria-selected": selected \? "true" : "false"/.test(le) && /aria-selected=\{selected \? "true" : "false"\}/.test(lr), le + lr);
  // an optgroup drawn as role="group" has no native label: its name is its caller's to give, required as an icon-only
  // control's is (figma-standard rule 40)
  const group = PROJECTS.recordSettings({ contract: 1, component: 'Menu group', folder: 'menu-group', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, title: { kind: 'text', parent: 'root', order: 0, content: 'Fruit' } }, variants: [] }, { ...HOUSE, elements: { 'Menu group': 'optgroup' } });
  const ge = toElement(group, 'menu-group', { naming: ELEMENT }), gr = toReact(group, 'menu-group', { naming: CLASS, stylesheet: '../styles/menu-group.css' });
  const gs = toSnippet(group, 'menu-group', { naming: ELEMENT });
  ok('an <optgroup> is drawn as role="group" named by its visible title, aria-labelledby that part by an id each drawing makes (code-standard rule 9)', /role: "group"/.test(ge) && /"aria-labelledby": titleId/.test(ge) && /"data-part": "title", id: titleId|id: titleId[^}]*"data-part": "title"|"data-part": "title"[^}]*id: titleId/.test(ge) && /const titleId = uid\(\)/.test(ge) && /import \{[^}]*uid[^}]*\} from '\.\.\/dom\.js'/.test(ge)
    && /aria-labelledby=\{titleId\}/.test(gr) && /id=\{titleId\}/.test(gr) && /const titleId = useId\(\)/.test(gr) && !/aria-label=|'aria-label': string|label: string/.test(gr)
    && /\$titleId = 'ds-'/.test(gs) && /aria-labelledby/.test(gs) && !/tabindex/.test(ge) && /export const uid/.test(DOM), ge + gr + gs);
  const bare = PROJECTS.recordSettings({ ...group, anatomy: { root: group.anatomy.root } }, { ...HOUSE, elements: { 'Menu group': 'optgroup' } });
  const be = toElement(bare, 'menu-group', { naming: ELEMENT });
  ok('…and one with no words of its own takes its name from its caller as its aria-label (figma-standard rule 40)', /"aria-label": label/.test(be) && !/titleId/.test(be), be); }

// an element gets only the attributes HTML gives it (report 8479e05d: every stated element was written as a button).
// `type` and its "button" are a <button>'s; `disabled` a form control's (https://html.spec.whatwg.org/multipage/indices.html#attributes-3)
{ const drawn = (element) => { const c = PROJECTS.recordSettings({ contract: 1, component: 'Pager', folder: 'pager', props: { disabled: { type: 'boolean', default: false, figma: 'Disabled' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', order: 0, content: 'One' } }, variants: [{ when: { disabled: true }, set: { 'root.opacity': 0.5 } }] }, { ...HOUSE, elements: { Pager: element } });
    return { c, el: toElement(c, 'pager', { naming: ELEMENT }), php: toSnippet(c, 'pager', { naming: KIRBY }), r: toReact(c, 'pager', { naming: CLASS, stylesheet: '../styles/pager.css' }) }; };
  const code = (x) => [x.el, x.php, x.r].map((t) => t.replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  const nav = drawn('nav');
  ok('an element the settings name that is no button gets no button type, in any framework', /h\("nav", \{ \.\.\.rest \}/.test(nav.el) && /<nav<\?= \$restAttrs \?>>/.test(nav.php) && /<nav \{\.\.\.rest\} className/.test(nav.r) && !/\btype ?[=:]|\$type/.test(code(nav)), code(nav));
  ok('…nor a disabled HTML does not give it: its Disabled is the attribute the sheet keys on, as a box\'s is, and the header says nothing announces it',
    /h\("ds-pager", \{ \.\.\.host, "data-disabled": String\(disabled\) \}/.test(nav.el) && /<ds-pager data-disabled="<\?= esc\(\$disabled \? 'true' : 'false', 'attr'\) \?>"/.test(nav.php) && /data-disabled=\{String\(disabled\)\}/.test(nav.r) && !/ disabled=\{/.test(nav.r)
    && [nav.el, nav.php, nav.r].every((t) => /frontend-build: disabled: HTML gives a <nav> no disabled attribute/.test(t)) && /\[data-disabled\]/.test(toCss(nav.c, 'pager', { naming: CLASS })), code(nav));
  const a = drawn('a');
  ok('…a link\'s state is its aria-disabled (WAI-ARIA 1.2), in every framework, and the rest of a disabled link is said (code-standard rule 62), its href the caller\'s', !/ disabled=\{|"button"/.test(code(a)) && !/aria-disabled/.test(code(nav))
    && /"aria-disabled": \(disabled\) \? 'true' : null/.test(a.el) && /\$disabled \? ' aria-disabled="true"' : ''/.test(a.php) && /aria-disabled=\{disabled \|\| undefined\}/.test(a.r) && /<a> no disabled attribute[^\n]*drops its href[^\n]*role="link"[^\n]*code-standard rule 62/.test(a.r), a.r);
  const plain = drawn(undefined);
  ok('…and a component no element is stated for says nothing announces its Disabled, and takes no aria-disabled', !/aria-disabled/.test(code(plain)) && [plain.el, plain.php, plain.r].every((t) => /disabled: no element or role is stated for it/.test(t)), plain.r);
  const typed = (x) => /type = "button"/.test(x.el) && /\$type = \$type \?\? 'button'/.test(x.php) && /type=\{type\}/.test(x.r), native = (x) => /\{ \.\.\.rest[^}]*disabled: disabled/.test(x.el) && /\$disabled \? ' disabled' : ''/.test(x.php) && / disabled=\{disabled\}/.test(x.r);
  const kinds = Object.fromEntries(['button', 'fieldset', 'input', 'select', 'textarea'].map((k) => [k, drawn(k)]));
  ok('…a button keeps both; the other form controls take disabled and no button type', typed(kinds.button) && Object.values(kinds).every(native) && Object.entries(kinds).every(([k, x]) => k === 'button' || !typed(x)), JSON.stringify(Object.entries(kinds).map(([k, x]) => [k, typed(x), native(x)])));
  ok('…and an <input> whose kind nothing states says so, never a button', /frontend-build: its input type: the settings name an <input>, not which kind/.test(kinds.input.el) && !/its input type/.test(kinds.select.el), kinds.input.el); }

// an element HTML gives no content (web-names.mjs VOID) is written with none, in every framework, and what the design draws
// in it is said, by name: React throws on a child of one, and a browser closes it before the child
{ const c = (element, anatomy = {}) => PROJECTS.recordSettings({ contract: 1, component: 'Rule', folder: 'rule', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ...anatomy }, variants: [] }, { ...HOUSE, elements: { Rule: element } });
  const glyph = { contract: 1, component: 'Mark', folder: 'mark', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'container', parent: 'root', order: 0 } }, variants: [] };
  const held = { line: { kind: 'container', name: 'Line', parent: 'root', order: 0 }, words: { kind: 'text', name: 'Words', parent: 'root', order: 1, content: 'One' }, mark: { kind: 'instance', name: 'Mark', component: 'Mark', parent: 'root', order: 2 } };
  const files = (x) => [toReact(x, 'rule', { naming: CLASS, library: { Rule: x, Mark: glyph } }), toElement(x, 'rule', { naming: ELEMENT, library: { Rule: x, Mark: glyph } }), toSnippet(x, 'rule', { naming: KIRBY, library: { Rule: x, Mark: glyph } })];
  const bad = [];
  for (const el of VOID) for (const [i, t] of files(c(el, held)).entries()) {
    if (!new RegExp(`frontend-build: its <${el}> holds nothing inside it in HTML[^\\n]*line, words, mark`, "i").test(t)) bad.push(`${el} ${i}: unsaid`);
    if (/One|Mark|"line"/.test(uncommented(t).replace(/^export const figma.*$/m, '')) || uncommented(t).includes(`</${el}>`)) bad.push(`${el} ${i}: ${uncommented(t).slice(-300)}`);
  }
  for (const [i, t] of files(c('hr')).entries()) if (/holds nothing inside it/.test(t) || t.includes('</hr>')) bad.push(`hr, nothing in it ${i}`);
  ok('an element HTML gives no content is written with none and no end tag, in each framework, what the design draws in it said by name', VOID.size > 10 && !bad.length, bad.slice(0, 4).join('\n')); }

// a name the file has already is never imported under: the placed component's, after Placed (code-names.mjs importNames)
{ const placing = (component, folder, ...others) => PROJECTS.recordSettings({ contract: 1, component, folder, props: { on: { type: 'boolean', default: false, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ...Object.fromEntries(others.map((o, i) => [`p${i}`, { kind: 'instance', component: o, parent: 'root', order: i }])) }, variants: [{ when: { on: true }, set: { 'root.opacity': 0.5 } }] }, HOUSE);
  const lib = (...cs) => Object.fromEntries(cs.map((x) => [x.component, x]));
  const bound = (src) => [...[...src.matchAll(/^import (?:type )?\{ (.*?) \}/gm)].flatMap((m) => m[1].split(', ').map((x) => x.split(' as ').pop())), ...[...src.matchAll(/^(?:export )?(?:type|function|const) (\w+)/gm)].map((m) => m[1])];
  const bad = [], react = (c, l) => toReact(c, c.folder, { naming: CLASS, library: l }), element = (c, l) => toElement(c, c.folder, { naming: ELEMENT, library: l });
  const own = placing('Icon button', 'icon-button', 'IconButton'), two = placing('Bar', 'bar', 'Icon button', 'IconButton'), l = lib(own, placing('IconButton', 'iconbutton'), two);
  const r = react(own, l), e = element(own, l);
  ok('a component placing one of its own name in code imports it under another, and draws that one', /import \{ IconButton as PlacedIconButton \} from '\.\.\/iconbutton\/iconbutton';/.test(r) && /<PlacedIconButton /.test(r) && /export function IconButton\(/.test(r)
    && /import \{ renderIconButton as renderPlacedIconButton \} from '\.\.\/iconbutton\/iconbutton\.js';/.test(e) && /, renderPlacedIconButton, \{/.test(e) && /export function renderIconButton\(/.test(e), `${r}\n${e}`);
  for (const [c, lb] of [[own, l], [two, l], ...['Own', 'ReactNode', 'String', 'Boolean', 'Array', 'Object', 'Holder props', 'ComponentPropsWithRef'].map((x) => { const h = placing('Holder', 'holder', x); return [h, lib(h, placing(x, 'leaf'))]; })]) for (const [how, src] of [['React', react(c, lb)], ['element', element(c, lb)]]) {
    const b = bound(src), twice = b.filter((x, i) => b.indexOf(x) !== i), shadow = b.filter((x) => ['String', 'Boolean', 'Array', 'Object', 'ReactNode', 'ComponentPropsWithRef', 'Own'].includes(x) && !new RegExp(`^(type ${x} |import type .*\\b${x}\\b)`, 'm').test(src));
    if (twice.length || shadow.length) bad.push(`${c.component} ${how}: ${[...twice, ...shadow].join()}`);
  }
  ok('no two names a generated file binds are one, and none is a global it reads', !bad.length, bad.join('\n')); }

// nor in its stories: a component named as a story or a type of that file is imported under another name (importNames), and
// no story takes a type's name
{ const bare = (component, props = {}) => PROJECTS.recordSettings({ contract: 1, component, folder: 'it', props, anatomy: { root: { kind: 'container' } }, variants: [] }, HOUSE), flag = (figma) => ({ [figma.toLowerCase()]: { type: 'boolean', default: false, figma } });
  const values = (src) => [...[...src.matchAll(/^import (?:type )?\{ (.*?) \}/gm)].flatMap((m) => m[1].split(', ').map((x) => x.split(' as ').pop())), ...[...src.matchAll(/^(?:export )?const (\w+)/gm)].map((m) => m[1])];
  const bad = [];
  for (const [name, props] of [['Default', {}], ['Story', {}], ['Meta', {}], ['StoryObj', {}], ['Open', flag('Open')], ['Card', flag('Meta')]]) {
    const src = toStories(bare(name, props), 'it', 'react'), own = values(src), types = [...src.matchAll(/^type (\w+)/gm)].map((m) => m[1]), to = name === 'Card' ? 'Card' : `Placed${name}`;
    if (new Set(own).size !== own.length || !src.includes(`import { ${name === to ? name : `${name} as ${to}`} } from './it';`) || !src.includes(`component: ${to},`) || !src.includes(`Meta<typeof ${to}>`) || types.includes(to)) bad.push(`${name}: ${src}`);
    const el = toStories(bare(name, props), 'it', 'web-components'), had = values(el);
    if (new Set(had).size !== had.length || !el.includes(`import { render${name} } from './it.js';`)) bad.push(`${name}, element: ${el}`);
  }
  ok('a component named Default, Story or Meta, or as one of its own stories, binds one name once in its stories file', !bad.length, bad.join('\n')); }

// a combination says the same with its props in any order: the same markup, to the byte
{ const c = (flip) => { const w = (x) => (flip ? Object.fromEntries(Object.entries(x).reverse()) : x); return PROJECTS.recordSettings({ contract: 1, component: 'Order', folder: 'order', props: { size: { type: 'enum', values: ['s', 'm'], default: 's', figma: 'Size' }, tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' }, open: { type: 'boolean', default: false, axis: true, figma: 'Open' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, modes: { theme: 'x' } }, t: { kind: 'text', parent: 'root', order: 0, content: 'One' }, gone: { kind: 'container', parent: 'root', order: 1 } },
    variants: [{ when: w({ size: 'm', tone: 'b' }), combination: true, set: { 'root.opacity': 0.5, 't.content': 'Two', 'root.modes': { theme: 'y' } }, remove: ['gone'] }, { when: w({ size: 'm', tone: 'b', open: true }), combination: true, set: { 'root.radius': 4 }, add: { more: { kind: 'container', parent: 'root', order: 2 } } }] }, HOUSE); };
  const files = (x) => ({ react: toReact(x, 'order', { naming: CLASS }), element: toElement(x, 'order', { naming: ELEMENT }), snippet: toSnippet(x, 'order', { naming: KIRBY }) });
  const a = files(c(false)), b = files(c(true));
  ok('a combination whose props are said in another order gives the same markup', /size === "m" && tone === "b"/.test(a.react) && Object.keys(a).every((k) => a[k] === b[k]), Object.keys(a).filter((k) => a[k] !== b[k]).map((k) => { const x = a[k].split('\n'), y = b[k].split('\n'), i = x.findIndex((v, j) => v !== y[j]); return `${k}\n< ${x[i]}\n> ${y[i]}`; }).join('\n')); }

/* ── the mapping and the stories ── */
const parity = toParity(library.Button, 'button', { naming: CLASS, library, settings: SAMPLE_SETTINGS });
const every = Object.entries(library.Button.props).filter(([, p]) => p.type === 'enum' || p.axis || (p.shows || []).length || p.role === 'interaction');
ok('the mapping names every option of every axis, so the run measures the whole set (code-standard rule 33)', every.every(([, p]) => parity.axes[p.figma] && Object.keys(parity.axes[p.figma]).length === (p.type === 'boolean' ? 2 : p.values.length)));
ok('a pointer state is forced on the element that takes it; a state the product sets is an arg by its name in code', parity.state === '.ds-button' && parity.axes.State.Hover.pseudo === 'hover' && parity.axes.State.Focus.pseudo === 'focus-visible' && parity.axes.State.Loading.state === 'loading' && parity.axes.Role.Secondary.roleOption === 'secondary');
ok('its layers are the stored paths, by the sheet\'s own selectors; the ring the root; a part kept inside a placed component by that component\'s own name (Glyph, its Icon renamed in the instance)', parity.layers['Content > Label'] === '.ds-button > .ds-button__content > .ds-button__label' && parity.layers['Focus ring'] === '.ds-button' && parity.layers['Content > Spinner > Glyph'] === '.ds-button > .ds-button__content > .ds-button__spinner > .ds-icon-container__icon');
ok('one whose component the library does not hold is that component\'s, not read here', toParity(library.Button, 'button', { naming: CLASS, library: {}, settings: SAMPLE_SETTINGS }).layers['Content > Spinner > Glyph'].skip);
// a part of a placed component at the props one variant places it with is that component's, though another variant
// places it at props that draw none (a status icon's Warning--filled at Failed, gone at Warning alt): read, not skipped
{ const status = { contract: 1, component: 'Status', props: { status: { type: 'enum', values: ['failed', 'alt'], figmaValues: ['Failed', 'Alt'], default: 'failed', figma: 'Status' } },
    anatomy: { root: { kind: 'container' }, fill: { kind: 'graphic', parent: 'root', order: 0 }, warn: { kind: 'graphic', parent: 'root', order: 1, background: 'C/red' } },
    variants: [{ when: { status: 'alt' }, remove: ['warn'], add: { alt: { kind: 'graphic', parent: 'root', order: 1, background: 'C/amber' } } }] };
  const field = { contract: 1, component: 'Field', props: { state: { type: 'enum', values: ['plain', 'warning', 'error'], figmaValues: ['Plain', 'Warning', 'Error'], default: 'plain', figma: 'State' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { state: 'warning' }, add: { status: { kind: 'instance', parent: 'root', component: 'Status', with: { Status: 'Alt' }, order: 0 }, 'status/fill': { kind: 'graphic', parent: 'status', order: 0 }, 'status/alt': { kind: 'graphic', parent: 'status', order: 1, background: 'C/amber' } } },
      { when: { state: 'error' }, add: { status: { kind: 'instance', parent: 'root', component: 'Status', with: { Status: 'Failed' }, order: 0 }, 'status/fill': { kind: 'graphic', parent: 'status', order: 0 }, 'status/warn': { kind: 'graphic', parent: 'status', order: 1, background: 'C/red' } } }] };
  const ls = toParity(field, 'field', { naming: ELEMENT, library: { Status: { ...status, folder: 'status' }, Field: { ...field, folder: 'field' } }, framework: 'web-components' }).layers;
  ok('a part a placed component draws at the props one variant places it with is read there, though another places it without', ls['Status > Warn'] === 'ds-field > [data-part="status"] > [data-part="warn"]' && ls['Status > Alt'] === 'ds-field > [data-part="status"] > [data-part="alt"]', JSON.stringify(ls)); }
// two parts at one stored path (a select's two ✏️ {value} texts, never drawn together): the mapping keeps that one path, as
// parity reads it (#2 is the second drawn in one variant), and hands each part's selector by its id beside it, unwritten
{ const sel = { contract: 1, component: 'Pick', props: { search: { type: 'boolean', default: false, figma: 'Search' } },
    anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', order: 0 }, 'box/value': { kind: 'text', parent: 'box', name: '✏️ {value}', content: 'A', order: 0 } },
    variants: [{ when: { search: true }, remove: ['box/value'], add: { 'box/searchValue': { kind: 'text', parent: 'box', name: '✏️ {value}', content: 'B', order: 0 } } }] };
  const m = toParity(sel, 'pick', { naming: ELEMENT, library: {}, framework: 'web-components' });
  ok('two parts at one stored path each keep their selector by id', !!m.byId && /search-value/.test(m.byId['box/searchValue']) && !!m.byId['box/value'] && !/search-value/.test(m.byId['box/value']));
  ok('and no path the store does not hold is written for them', Object.keys(m.layers).join(',') === 'Box,Box > ✏️ {value}' && !JSON.stringify(m).includes('byId')); }
// two parts at one stored path drawn side by side (a boolean adds a second Button before the first): the store spells
// them as that variant's tree does, the added one plain and the first #2, and the mapping names each by that path, so
// the governed reading takes each as its own element (2026-12-02: the path was written once and the reading refused it)
{ const { derive, bridge } = (await import('node:module')).createRequire(import.meta.url)('./derive.cjs');
  const { governedReading } = await import('./from-code.mjs');
  const { expand: rendered } = await import('../parity/project.mjs');
  // (`leaf`: Buttons with no layers inside, the reviewer's layout that read swapped: a label under each was refused instead)
  const btn = (t, index, leaf) => ({ name: 'Button', type: 'INSTANCE', instanceOf: `Button / Role=${t}`, index, layout: 'HORIZONTAL', w: 60, h: 24, children: leaf ? [] : [{ name: 'Label', type: 'TEXT', text: t, w: 40, h: 16 }] });
  const v = (name, kids, leaf, all = kids) => ({ name, type: 'COMPONENT', w: 200, h: 40, layout: 'HORIZONTAL', children: [{ name: 'Buttons', type: 'FRAME', layout: 'HORIZONTAL', w: 200, h: 24, children: kids.map((t) => btn(t, all.indexOf(t), leaf)) }] });
  // (each Button's `index` its place among all the Buttons' children, the hidden one counted, as the walk records it
  // (0.83.0): its place in the variant that shows them all, the one with Extra on)
  const bar = (props, variants, leaf = false) => {
    const all = new Map(variants.filter(([n]) => n.includes(', Extra=True')).map(([n, kids]) => [n.replace(', Extra=True', ''), kids]));
    return { name: 'Toolbar', id: '9:1', key: 'k', props, links: { Extra: { kind: 'visible', layers: [['Buttons', 'Button']] } }, variants: variants.map(([n, kids]) => v(n, kids, leaf, all.get(n.replace(', Extra=True', '')))) };
  };
  // the mapping to-markup writes for a stored set, and the governed reading of it: each element by its own selector
  // (byId, the writer's own), or a refusal; never one element read by another's selector
  // (`edit`: a change to the derived contract no Figma tree gives, as derive names a renamed or moved layer anew)
  const readOf = (spec, edit = () => {}) => {
    const c = derive(spec, [], { settings: HOUSE }); edit(c);
    const m = toParity(c, 'toolbar', { naming: ELEMENT, library: { Toolbar: c }, framework: 'web-components' });
    try { return { m, read: governedReading({ mapping: m, variants: new Map() }, bridge(spec), {}).elements() }; } catch (e) { return { m, why: e.message }; }
  };
  // (every part the writer draws read, each by its own: one missing is not passed over; 2026-12-02, review)
  const own = ({ m, read }) => !!read && Object.keys(m.byId).every((id) => read[id] && read[id].selector === m.byId[id]);
  const one = readOf(bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go']], ['Size=md, Extra=True', ['More', 'Go']]]));
  ok('two parts a variant draws side by side under one name each take the path the store gives them, and the mapping reads both, each by its own selector',
    own(one) && one.read['buttons/button'] && one.read['buttons/extraButton'] && one.read['buttons/button/label'] && one.read['buttons/extraButton/label'], one.why || JSON.stringify([one.m.layers, one.read]));
  // (2026-12-02, review) a variant drawing only one of them numbers it plain: its paths are written for it, each the part
  // the store puts there (the second path the one it does not draw, measured absent), as the engine renders that variant
  const at = rendered(one.m, [{ name: 'Size=md' }, { name: 'Size=md, Extra=True' }]);
  const lone = at.get('Size=md').layers, both = at.get('Size=md, Extra=True').layers, B = 'Buttons > Button';
  ok('…and a variant that draws one of them has its own paths, each the part the store puts there',
    lone[B] === one.m.byId['buttons/button'] && lone[`${B}#2`] === one.m.byId['buttons/extraButton'] && lone[`${B} > Label`] === one.m.byId['buttons/button/label']
    && both[B] === one.m.byId['buttons/extraButton'] && both[`${B}#2`] === one.m.byId['buttons/button'], JSON.stringify([one.m.layersWhen, lone, both]));
  // two variants drawing both in opposite orders: no one numbering holds, so the reading refuses, never swaps
  const flip = readOf(bar({ Extra: 'BOOLEAN', Side: ['Left', 'Right'] }, [['Side=Left', ['Go']], ['Side=Right', ['Go']], ['Side=Left, Extra=True', ['More', 'Go']], ['Side=Right, Extra=True', ['Go', 'More']]], true));
  ok('…two variants that draw them in opposite orders are refused, never read swapped', !flip.read ? /several elements|say no order/.test(flip.why) : own(flip), flip.why || JSON.stringify([flip.m.layers, flip.read]));
  // a repeated Button with a boolean adding a third in front: the first two change places, refused or each its own
  const front = readOf(bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go', 'Two']], ['Size=md, Extra=True', ['More', 'Go', 'Two']]], true));
  ok('…a third added in front of a repeated pair is refused or read each by its own, never swapped', !front.read ? /several elements|say no order/.test(front.why) : own(front), front.why || JSON.stringify([front.m.layers, front.read]));
  // and added behind them, the third is #3, the pair's own numbering kept
  const behind = readOf(bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go', 'Two']], ['Size=md, Extra=True', ['Go', 'Two', 'More']]]));
  ok('…a third added behind a repeated pair is #3, all three read by their own', own(behind) && Object.keys(behind.read).filter((id) => /^buttons\/[^/]+$/.test(id)).length === 3 && `${B}#3` in behind.m.layers, behind.why || JSON.stringify([behind.m.layers, behind.read]));
  // (2026-12-02, review) a prop that moves them with no word in variant names (no axis) cannot match the variant that
  // numbers them otherwise: its paths were dropped in silence and the default variant read the More Button as Go. Now
  // they are left one path, which the reading refuses
  { const spec = bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go']], ['Size=md, Extra=True', ['More', 'Go']]]);
    const c = derive(spec, [], { settings: HOUSE }); delete c.props.extra.shows;
    const m = toParity(c, 'toolbar', { naming: ELEMENT, library: { Toolbar: c }, framework: 'web-components' });
    let why = '';
    try { governedReading({ mapping: m, variants: new Map() }, bridge(spec), {}).elements(); } catch (e) { why = e.message; }
    ok('…moved by a prop variant names do not spell: not numbered, the one path refused, never read wrong where it moves them',
      !(`${B}#2` in m.layers) && !m.layersWhen && /several elements/.test(why), JSON.stringify([m.layers, m.layersWhen, why])); }
  // (2026-12-02, round-3 review) a prop that only styles a namesake, spelt in no variant name, moves nothing: the group
  // stays numbered by the prop that does move it, where its wordlessness left it one path
  { const spec = bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go']], ['Size=md, Extra=True', ['More', 'Go']]]);
    const c = derive(spec, [], { settings: HOUSE });
    c.props.dim = { type: 'boolean', default: false };
    c.variants.push({ when: { dim: true }, set: { 'buttons/button.opacity': 0.5 } });
    const m = toParity(c, 'toolbar', { naming: ELEMENT, library: { Toolbar: c }, framework: 'web-components' });
    ok('…a wordless prop that only styles a namesake leaves the group numbered by the prop that moves it',
      `${B}#2` in m.layers && (m.layersWhen || []).length === 1 && JSON.stringify(Object.keys(m.layersWhen[0].when)) === '["Extra"]', JSON.stringify([m.layers, m.layersWhen])); }
  // (2026-12-02, round-3 and round-4 reviews) the drawings that number them are as many as the stories at most, counted
  // over the props that can move them: twelve that only style a namesake are read past, never refused; thirteen that
  // move it are refused, past 4096, and named
  { const base = () => derive(bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go']], ['Size=md, Extra=True', ['More', 'Go']]]), [], { settings: HOUSE });
    const many = (n, set) => { const c = base(); for (let i = 0; i < n; i++) { c.props[`b${i}`] = { type: 'boolean', default: false, figma: `B${i}`, axis: true }; c.variants.push({ when: { [`b${i}`]: true }, set }); } return c; };
    const write = (c) => { try { return toParity(c, 'toolbar', { naming: ELEMENT, library: { Toolbar: c }, framework: 'web-components' }); } catch (e) { return e.message; } };
    const styled = write(many(12, { 'buttons/button.opacity': 0.5 }));
    ok('…props that only style a namesake count for nothing: twelve of them leave it read, numbered by the one that moves it',
      typeof styled === 'object' && `${B}#2` in styled.layers && (styled.layersWhen || []).length === 1 && JSON.stringify(Object.keys(styled.layersWhen[0].when)) === '["Extra"]', JSON.stringify(styled));
    // (each adds a Button of its own to the box: thirteen props that change which namesakes are drawn)
    const moving = (() => { const c = base(); for (let i = 0; i < 12; i++) { c.props[`b${i}`] = { type: 'boolean', default: false, figma: `B${i}`, axis: true }; c.variants.push({ when: { [`b${i}`]: true }, add: { [`buttons/b${i}`]: { kind: 'container', parent: 'buttons', name: 'Button', order: 2 + i } } }); } return write(c); })();
    ok('…props that move the namesakes past 4096 ways are refused, those props named, never numbered from some of them',
      typeof moving === 'string' && /\(extra, b0, .*b11\) draw them 8192 ways, past the 4096.*\(the props found so far: the search for more stopped there\)$/.test(moving), moving); }
  // (2026-12-02, round-5 to round-7 reviews) a part from outside the group that could be drawn among them, by any
  // variant's edits together or not, leaves them one path, said, and read from the contract alone: no chain of variants
  // is searched for, so none is missed. (derive names a layer renamed or moved in Figma anew, an add and a remove, so
  // these edits are written on the derived contract, `readOf`'s edit, and the store read, through bridge, is the Figma
  // tree's, which draws the two Buttons but not the edit; a second refusal below reads ids that hold the part too.) The
  // reading's refusal says the part and the props
  const pair = () => bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go']], ['Size=md, Extra=True', ['More', 'Go']]]);
  const axis = (c, k, figma) => { c.props[k] = { type: 'boolean', default: false, figma, axis: true }; };
  const outside = (edit) => readOf(pair(), edit);
  // a Spacer one prop renames Button
  const join = outside((c) => { c.anatomy['buttons/spacer'] = { kind: 'container', parent: 'buttons', name: 'Spacer', order: 2 }; axis(c, 'join', 'Join'); c.variants.push({ when: { join: true }, set: { 'buttons/spacer.name': 'Button' } }); });
  ok('…a part a prop renames into the namesakes from outside: left one path, and the reading\'s refusal says the part and the prop',
    !(`${B}#2` in join.m.layers) && !join.m.layersWhen && /several elements of the design \(buttons\/button, buttons\/extraButton\): a part from outside \(buttons\/spacer\) can be drawn among them by Join$/.test(join.why || ''), join.why || JSON.stringify(join.m.layers));
  // a pair no one variant names: one adds the Spacer, the other renames it
  const sp = outside((c) => { axis(c, 'sp', 'Sp'); axis(c, 'join', 'Join'); c.variants.push({ when: { sp: true }, add: { 'buttons/spacer': { kind: 'container', parent: 'buttons', name: 'Spacer', order: 2 } } }, { when: { join: true }, set: { 'buttons/spacer.name': 'Button' } }); });
  ok('…two props that put it there only together, which no one variant names: left one path, both props said',
    !(`${B}#2` in sp.m.layers) && /a part from outside \(buttons\/spacer\) can be drawn among them by Sp, Join$/.test(sp.why || ''), sp.why || JSON.stringify(sp.m.layers));
  // a chain of three: one adds a Spacer elsewhere, one moves it into the box, one renames it
  const chain = outside((c) => { axis(c, 'a', 'A'); axis(c, 'b', 'B'); axis(c, 'cc', 'C');
    c.variants.push({ when: { a: true }, add: { 'spacer': { kind: 'container', parent: 'root', name: 'Spacer', order: 1 } } }, { when: { b: true }, set: { 'spacer.parent': 'buttons', 'spacer.order': 2 } }, { when: { cc: true }, set: { 'spacer.name': 'Button' } }); });
  // (2026-12-02, round-11 review) a part added elsewhere by one prop and straight among them by another: the second's
  // alone, the first bringing it nowhere near them
  const direct = outside((c) => { axis(c, 'a', 'A'); axis(c, 'd', 'D');
    c.variants.push({ when: { a: true }, add: { 'spacer': { kind: 'container', parent: 'root', name: 'Spacer', order: 1 } } }, { when: { d: true }, add: { 'spacer': { kind: 'container', parent: 'buttons', name: 'Button', order: 2 } } }); });
  ok('…a part one prop adds straight among them is that prop\'s alone, never the one that adds it elsewhere',
    !(`${B}#2` in direct.m.layers) && /\(spacer\) can be drawn among them by D$/.test((direct.m.unnumbered || {})[B] || ''), JSON.stringify([direct.m.layers, direct.m.unnumbered]));
  ok('…a chain of three that puts it there: left one path, the part and every prop said',
    !(`${B}#2` in chain.m.layers) && /\(spacer\) can be drawn among them by A, B, C/.test((chain.m.unnumbered || {})[B] || '') && /by A, B, C$/.test(chain.why || ''), chain.why || JSON.stringify([chain.m.layers, chain.m.unnumbered]));
  // and a box with another part beside them no variant renames or moves in: numbered as before
  const beside = outside((c) => { axis(c, 'sp', 'Sp'); c.variants.push({ when: { sp: true }, add: { 'buttons/spacer': { kind: 'container', parent: 'buttons', name: 'Spacer', order: 2 } } }); });
  // (round 6's store-side refusal, beside it: ids that hold the part from outside at the path too, as a store whose
  // tree draws it there has them)
  { let why = '';
    try { governedReading({ mapping: join.m, variants: new Map() }, { props: {}, ids: { Buttons: ['buttons'], [B]: ['buttons/button', 'buttons/extraButton', 'buttons/spacer'], 'Buttons > Spacer': ['buttons/spacer'] } }, {}).elements(); } catch (e) { why = e.message; }
    ok('…and where the store holds the part at their path too, the refusal names it there', /several elements of the design \(buttons\/button, buttons\/extraButton, buttons\/spacer\): a part from outside \(buttons\/spacer\) can be drawn among them by Join$/.test(why), why); }
  // (2026-12-02, round-8 review) a name set to null is the one the part's id says, as expand draws it: button_9, a Spacer
  // in the box, is a Button where a variant unsets its name
  const unset = outside((c) => { c.anatomy['buttons/button_9'] = { kind: 'container', parent: 'buttons', name: 'Spacer', order: 2 }; axis(c, 'plain', 'Plain'); c.variants.push({ when: { plain: true }, set: { 'buttons/button_9.name': null } }); });
  ok('…a name set to null is the one its id says: a Spacer unnamed into a Button leaves them one path, said',
    !(`${B}#2` in unset.m.layers) && /a part from outside \(buttons\/button_9\) can be drawn among them by Plain/.test((unset.m.unnumbered || {})[B] || ''), JSON.stringify([unset.m.layers, unset.m.unnumbered]));
  // (2026-12-02, round-8 review) a namesake a prop renames away leaves the rest numbered otherwise: one path, said
  const away = outside((c) => { axis(c, 'alt', 'Alt'); c.variants.push({ when: { alt: true }, set: { 'buttons/extraButton.name': 'Other' } }); });
  ok('…a namesake a prop renames away leaves them one path, said',
    !(`${B}#2` in away.m.layers) && /a namesake \(buttons\/extraButton\) can leave them by Alt/.test((away.m.unnumbered || {})[B] || ''), JSON.stringify([away.m.layers, away.m.unnumbered]));
  // (2026-12-02, round-8 review) two groups whose paths come to one (each Button's Labels, the Buttons left one path)
  // each say their cause there, neither over the other's
  const twoAt = outside((c) => {
    axis(c, 'join', 'Join'); axis(c, 'p', 'P'); axis(c, 'q', 'Q');
    c.anatomy['buttons/spacer'] = { kind: 'container', parent: 'buttons', name: 'Spacer', order: 2 };
    c.variants.push({ when: { join: true }, set: { 'buttons/spacer.name': 'Button' } });
    for (const [b, k] of [['buttons/button', 'p'], ['buttons/extraButton', 'q']]) {
      const into = c.anatomy[b] ? c.anatomy : c.variants.find((v) => (v.add || {})[b]).add;
      into[`${b}/icon`] = { kind: 'container', parent: b, name: 'Icon', order: 1 };
      c.variants.push({ when: { [k]: true }, set: { [`${b}/icon.name`]: 'Label' } });
    }
  });
  const at2 = (twoAt.m.unnumbered || {})[`${B} > Label`] || '';
  ok('…two groups whose paths come to one each say their cause there, joined',
    /\(buttons\/button\/icon\) can be drawn among them by P/.test(at2) && /\(buttons\/extraButton\/icon\) can be drawn among them by Extra, Q/.test(at2) && /; /.test(at2), JSON.stringify([twoAt.m.layers, twoAt.m.unnumbered]));
  // (2026-12-02, round-8 review) a group of one says the cause too, where a part could join it: the reading's refusal
  // of its path names the part
  const single = readOf(bar({ Size: ['md'] }, [['Size=md', ['Go']]]), (c) => { c.anatomy['buttons/spacer'] = { kind: 'container', parent: 'buttons', name: 'Spacer', order: 1 }; axis(c, 'join', 'Join'); c.variants.push({ when: { join: true }, set: { 'buttons/spacer.name': 'Button' } }); });
  ok('…a group of one a part could join says it: the mapping\'s cause names the part and the prop',
    /a part from outside \(buttons\/spacer\) can be drawn among them by Join/.test((single.m.unnumbered || {})[B] || ''), JSON.stringify([single.m.layers, single.m.unnumbered]));
  { let why = '';
    try { governedReading({ mapping: single.m, variants: new Map() }, { props: {}, ids: { Buttons: ['buttons'], [B]: ['buttons/button', 'buttons/spacer'], 'Buttons > Spacer': ['buttons/spacer'] } }, {}).elements(); } catch (e) { why = e.message; }
    ok('…and the reading\'s refusal of its path, where the store holds both there, names the part', /several elements of the design \(buttons\/button, buttons\/spacer\): a part from outside \(buttons\/spacer\) can be drawn among them by Join$/.test(why), why); }
  // (2026-12-02, round-9 review) names as to-figma draws them (layers.mjs layerName): a part a boolean off by default
  // shows (showExtraButton, shown by Show extra) is a Button where a variant unsets its name; a slot bound to a prop is
  // named for that prop
  const shown = outside((c) => { c.props.showExtra = { type: 'boolean', default: false, figma: 'Show extra', shows: ['buttons/showExtraButton'] };
    c.anatomy['buttons/showExtraButton'] = { kind: 'container', parent: 'buttons', name: 'Spacer', order: 2, shownBy: 'Show extra', shownKey: 'showExtra' };
    axis(c, 'plain', 'Plain'); c.variants.push({ when: { plain: true }, set: { 'buttons/showExtraButton.name': null } }); });
  // (2026-12-23) its own name is the one the contract records, as to-figma reads it: with none, its id's words, said, never
  // cut out of the id by the boolean's name
  { const nameless = (c) => unsaidOf(c).filter((u) => u.kind === 'unnamed'), of = (name, set = null) => ({ contract: 1, component: 'Bar', props: { showExtra: { type: 'boolean', default: false, figma: 'Show extra', shows: ['showExtraButton'] }, plain: { type: 'boolean', default: false, axis: true, figma: 'Plain' } },
      anatomy: { root: { kind: 'container' } }, variants: [{ when: { showExtra: true }, add: { showExtraButton: { kind: 'container', parent: 'root', ...(name != null && { name }) } } }, ...(set ? [{ when: { plain: true }, set }] : [])] });
    ok('…a part a boolean shows, its name unset, is named by its id\'s words, as to-figma draws it, never cut to Button: no namesake of the Buttons',
      `${B}#2` in shown.m.layers && !/showExtraButton/.test((shown.m.unnumbered || {})[B] || ''), JSON.stringify([shown.m.layers, shown.m.unnumbered]));
    ok('…and one with no name recorded, or unset by a variant, is said once in the one shape; one that records its name is not',
      [of(null), of('Button', { 'showExtraButton.name': null })].every((c) => { const u = nameless(c); return u.length === 1 && u[0].at === 'showExtraButton' && /Show extra/.test(u[0].why) && /Show extra button/.test(u[0].why); }) && !nameless(of('Button')).length, JSON.stringify([nameless(of(null)), nameless(of('Button'))])); }
  { const c = derive(pair(), [], { settings: HOUSE });
    c.props.tools = { type: 'slot', figma: 'Tools' };
    c.anatomy['buttons/holder'] = { kind: 'slot', parent: 'buttons', name: 'Holder', order: 2, content: '{tools}' };
    const m = toParity(c, 'toolbar', { naming: ELEMENT, library: { Toolbar: c }, framework: 'web-components' }), drawn = plan(c).variants[0].anatomy['buttons/holder'].name;
    ok('…a slot bound to a prop is named for it, as to-figma draws it, in the paths too', drawn === 'Tools' && 'Buttons > Tools' in m.layers && !('Buttons > Holder' in m.layers), JSON.stringify([drawn, Object.keys(m.layers)])); }
  ok('…a part beside them that never takes their name or place leaves them numbered, each read by its own',
    `${B}#2` in beside.m.layers && !beside.m.unnumbered && !!beside.read && beside.read['buttons/button'].selector === beside.m.byId['buttons/button'] && beside.read['buttons/extraButton'].selector === beside.m.byId['buttons/extraButton'], beside.why || JSON.stringify(beside.m.layers));
  // (2026-12-02, review) namesakes inside namesakes: a Label a boolean adds in front of the Go Button's own, inside the
  // Button the first boolean moves. One entry per group wrote the other's paths at its default numbering, and the default
  // variant read the added Label as the Button's own; each drawing now places both groups at once
  { const c = derive(bar({ Extra: 'BOOLEAN', Size: ['md'] }, [['Size=md', ['Go']], ['Size=md, Extra=True', ['More', 'Go']]]), [], { settings: HOUSE });
    c.props.sub = { type: 'boolean', default: false, figma: 'Sub', shows: ['buttons/button/subLabel'] };
    c.variants.push({ when: { sub: true }, set: { 'buttons/button/label.order': 1 }, add: { 'buttons/button/subLabel': { kind: 'text', parent: 'buttons/button', content: 'Sub', order: 0, name: 'Label' } } });
    const m = toParity(c, 'toolbar', { naming: ELEMENT, library: { Toolbar: c }, framework: 'web-components' });
    const names = ['Size=md', 'Size=md, Extra=True', 'Size=md, Sub=True', 'Size=md, Extra=True, Sub=True'];
    const at = rendered(m, names.map((name) => ({ name }))), inv = Object.fromEntries(Object.entries(m.byId).map(([k, x]) => [x, k]));
    const ids = (n) => Object.fromEntries(Object.entries(at.get(n).layers).map(([k, x]) => [k, inv[x]]));
    // what the store puts at each path in each variant (a path the variant does not draw names one it leaves out)
    const want = {
      'Size=md': { [B]: 'buttons/button', [`${B} > Label`]: 'buttons/button/label', [`${B} > Label#2`]: 'buttons/button/subLabel', [`${B}#2`]: 'buttons/extraButton' },
      'Size=md, Extra=True': { [B]: 'buttons/extraButton', [`${B} > Label`]: 'buttons/extraButton/label', [`${B}#2`]: 'buttons/button', [`${B}#2 > Label`]: 'buttons/button/label', [`${B}#2 > Label#2`]: 'buttons/button/subLabel' },
      'Size=md, Sub=True': { [B]: 'buttons/button', [`${B} > Label`]: 'buttons/button/subLabel', [`${B} > Label#2`]: 'buttons/button/label' },
      'Size=md, Extra=True, Sub=True': { [B]: 'buttons/extraButton', [`${B}#2`]: 'buttons/button', [`${B}#2 > Label`]: 'buttons/button/subLabel', [`${B}#2 > Label#2`]: 'buttons/button/label' },
    };
    ok('…namesakes inside namesakes each have their place in every variant, neither group\'s paths laid over the other\'s',
      names.every((n) => Object.entries(want[n]).every(([k, id]) => ids(n)[k] === id)), JSON.stringify([m.layersWhen, names.map(ids)])); }
}
const rows = toParity(library['Nav panel'], 'nav-panel', { naming: ELEMENT, library, framework: 'web-components' }).layers;
ok('a repeat is its place among its own, whatever else the box holds', rows['List > Item#2'] === 'ds-nav-panel > [data-part="list"] > [data-part="item"]:nth-child(2 of [data-part="item"])');
ok('the story id is Storybook\'s for the title, a platform\'s library its own', toParity(library.Button, 'button', { naming: CLASS, library, platform: 'web' }).storyId === 'design-system-button-web--default' && storyIdOf('Design system/Nav item', 'Default') === 'design-system-nav-item--default');
const stories = toStories(library.Button, 'button', 'react', { library });
ok('stories: typed by satisfies, the accessibility check failing the run, one for each value and each yes-or-no', /satisfies Meta<typeof Button>;/.test(stories) && /a11y: \{ test: 'error' \}/.test(stories) && ['ShowIcon', 'SizeSm', 'RoleOptionSecondary', 'Disabled', 'StateLoading'].every((s) => new RegExp(`export const ${s}: Story = \\{ args`).test(stories)));
const files = filesFor(library.Button, 'button', { framework: 'react', naming: CLASS, library });
ok('a folder gets the component, its mapping and its stories, each with the banner; the stories export no mapping', Object.keys(files).join() === 'button.tsx,parity.mjs,button.stories.tsx' && Object.values(files).every((b) => b.includes(BANNER)) && !/parity/.test(files['button.stories.tsx']));

/* ── the CLI: a repo's components folder, its framework and naming from its config ── */
const require = createRequire(import.meta.url);
const cli = (repo) => execFileSync(process.execPath, [fileURLToPath(new URL('./to-markup.mjs', import.meta.url)), '--repo', repo], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const repoWith = (config) => { const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-markup-')); fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify(config)); fs.cpSync(DIR, path.join(repo, 'components'), { recursive: true }); return repo; };
{
  const repo = repoWith({ framework: 'react', paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: CLASS } });
  try {
    fs.writeFileSync(path.join(repo, 'components', 'badge', 'badge.tsx'), '// by hand\n');
    const out = cli(repo);
    ok('the CLI writes every component\'s folder, and keeps a file the project took over', new RegExp(`${folders.length * 3 - 1} file\\(s\\) written, 1 kept, react`).test(out) && fs.readFileSync(path.join(repo, 'components', 'badge', 'badge.tsx'), 'utf8') === '// by hand\n', out);
    ok('a component imports the sheet to-code writes, by its path from the folder', fs.readFileSync(path.join(repo, 'components', 'button', 'button.tsx'), 'utf8').includes('import "../../styles/button.css";'));
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
  // the loaders record every contract they read: none is read under the house's settings unsaid-for (a separate
  // process each, since a line is said once a process)
  const unrecorded = (args) => { const { spawnSync } = require('node:child_process'); const r = spawnSync(process.execPath, args, { encoding: 'utf8' }); return (r.stderr.match(/handed in with no library.s settings recorded/g) || []).length + (r.status ? 1000 : 0); };
  const toMarkup = fileURLToPath(new URL('./to-markup.mjs', import.meta.url)), site = fileURLToPath(new URL('./site.mjs', import.meta.url)), official = fileURLToPath(new URL('./official.mjs', import.meta.url));
  const fresh = repoWith({ framework: 'react', paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: CLASS } });
  try {
    { const u = unrecorded([toMarkup, '--repo', fresh]); ok('the to-markup CLI (filesFor) reads every contract under its library\'s settings', u === 0, String(u)); }
    ok('…and drawnAll, given the library the loader reads', unrecorded(['--input-type=module', '-e', `import { contracts } from ${JSON.stringify(official)}; import { drawnAll } from ${JSON.stringify(site)};
      const where = { paths: { components: ${JSON.stringify(path.join(fresh, 'components'))} } };
      drawnAll(Object.fromEntries(contracts(where).map(({ folder, contract }) => [contract.component, { ...contract, folder }])), { dir: null });`]) === 0);
  } finally { fs.rmSync(fresh, { recursive: true, force: true }); }
  const wc = repoWith({ framework: 'web-components', paths: { components: 'components' }, styles: { naming: ELEMENT } });
  try {
    ok('for web components it writes the one helper every component builds with, beside them', /written, 0 kept, web-components/.test(cli(wc)) && fs.readFileSync(path.join(wc, 'components', 'dom.js'), 'utf8') === DOM);
  } finally { fs.rmSync(wc, { recursive: true, force: true }); }
  const kirby = repoWith({ framework: 'kirby', paths: { components: 'components' }, styles: { naming: KIRBY } });
  try {
    const out = cli(kirby);
    ok('for Kirby it writes each folder\'s snippet, mapping and gallery story file, and no helper of its own', new RegExp(`${folders.length * 3} file\\(s\\) written, 0 kept, kirby`).test(out) && fs.existsSync(path.join(kirby, 'components', 'button', 'button.php')) && fs.existsSync(path.join(kirby, 'components', 'button', 'button.stories.php')) && fs.existsSync(path.join(kirby, 'components', 'button', 'parity.mjs')) && !fs.existsSync(path.join(kirby, 'components', 'dom.js')), out);
  } finally { fs.rmSync(kirby, { recursive: true, force: true }); }
  const wrong = repoWith({ framework: 'react', paths: { components: 'components' }, styles: { naming: ELEMENT } });
  try {
    let said = '';
    try { cli(wrong); } catch (e) { said = String(e.stderr); }
    ok('a repo whose naming its framework\'s markup cannot carry is refused, saying what to set', /naming's kind to "class"/.test(said), said);
  } finally { fs.rmSync(wrong, { recursive: true, force: true }); }
}

/* ── a Kirby snippet: written as text, linted and rendered by PHP, through the scaffold's own helper ── */
const hasPhp = (() => { try { execFileSync('php', ['-v'], { stdio: 'pipe' }); return true; } catch { return false; } })();
// a folder of snippets as the scaffold lays them out, and a renderer standing in for Kirby's snippet(), esc() and
// $slots; ds_attrs() is the scaffold's own, read from its plugin
const PLUGIN = fs.readFileSync(fileURLToPath(new URL('../../skills/frontend-build/assets/design-system-scaffold/plugin/index.php', import.meta.url)), 'utf8');
const ATTRS = /function __PREFIX___attrs[\s\S]*?\n\}\n/.exec(PLUGIN)[0].replaceAll('__PREFIX__', 'ds');
const RENDER = `<?php
// a notice or a warning (a variable read before it is set) fails the render
error_reporting(E_ALL); set_error_handler(function ($n, $s, $f, $l) { throw new ErrorException("$s at $f:$l"); });
function esc($s, $context = 'html') { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
${ATTRS}
class NoSlots { public function __call($name, $args) { return null; } }
function snippet($name, $data = []) {
  $__file = $GLOBALS['DIR'] . '/' . substr($name, 3) . '/' . substr($name, 3) . '.php';
  (function () use ($__file, $data) { extract($data); $slots = new NoSlots(); $slot = null; include $__file; })();
}
$DIR = $argv[1];
$out = [];
foreach (json_decode(stream_get_contents(STDIN), true) as [$name, $data]) { ob_start(); snippet('ds/' . $name, $data); $out[] = ob_get_clean(); }
echo json_encode($out);
`;
const snippets = (contracts) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'to-markup-kirby-'));
  for (const [folder, c] of contracts) { fs.mkdirSync(path.join(dir, folder), { recursive: true }); fs.writeFileSync(path.join(dir, folder, `${folder}.php`), toSnippet(c, folder, { naming: KIRBY, library })); }
  fs.writeFileSync(path.join(dir, 'render.php'), RENDER);
  return dir;
};
const render = (dir, jobs) => JSON.parse(execFileSync('php', [path.join(dir, 'render.php'), dir], { input: JSON.stringify(jobs), encoding: 'utf8' }));
// a tree as one string: each element, its attributes in name order, its words; whitespace between elements left out
const CANON = `function canon(n) { return n.nodeType === 3 ? (n.data.trim() ? JSON.stringify(n.data) : '') : n.nodeType !== 1 ? '' : '<' + n.localName + [...n.attributes].map((a) => ' ' + a.name + '=' + JSON.stringify(a.value)).sort().join('') + '>' + [...n.childNodes].map(canon).join('') + '</' + n.localName + '>'; }`;
const lints = (file) => { try { execFileSync('php', ['-l', file], { stdio: 'pipe' }); return true; } catch { return false; } };

const snip = toSnippet(library.Button, 'button', { naming: KIRBY, library });
// covers markup: button
// covers kb: code-a11y.aria-the-first-rule-and-when-it-is.1
ok('Kirby: the host carries the variant, the native button inside it the behaviour, as the scaffold\'s worked button does', /<ds-button [^\n]*data-size="<\?= esc\(\$size, 'attr'\) \?>"[^\n]*<\?= \$hostAttrs \?>>\n  <button type=/.test(snip));
ok('Kirby: every value is escaped for where it lands: an attribute\'s for an attribute, the text\'s for text', /<\?= esc\(\$label\) \?>/.test(snip) && [...snip.matchAll(/<\?= (\$\w+) \?>/g)].every((m) => ['$restAttrs', '$hostAttrs'].includes(m[1])));
// covers markup: button
// covers kb: code-a11y.hidden-content.6
ok('Kirby: Disabled is the button\'s own, busy its aria-disabled, and the click a busy button refuses a gap for the page\'s script', /<\?= \$disabled \? ' disabled' : '' \?>/.test(snip) && /<\?= \$state === 'loading' \? ' aria-disabled="true"' : '' \?>/.test(snip) && /frontend-build: state: the page's script refuses the click/.test(snip));
ok('Kirby: a placed component is its own snippet, given its values by its names and the part\'s hook as its host', /<\?php snippet\('ds\/icon-container', \['icon' => 'loader-circle', 'size' => '16', 'host' => \['data-part' => 'spinner'\]\]\) \?>/.test(snip));
ok('Kirby: what a caller adds reaches the button through the scaffold\'s helper, and the host through its own', /\$restAttrs = ds_attrs\(\$attrs \?\? \[\]\);/.test(snip) && /\$hostAttrs = ds_attrs\(\$host \?\? \[\]\);/.test(snip));
// (its slot layer bound to the prop, as the design binds one: S2 NG-b takes no slot by a name that only ends like it)
const boundStepper = PROJECTS.recordSettings(JSON.parse(JSON.stringify(shapes.Stepper)), PROJECTS.contractSettings(shapes.Stepper));
boundStepper.variants[0].add.showMoreActionsSlot.content = '{actionsSlot}';
ok('Kirby: a slot is Kirby\'s own, a named one by its prop', /<\?= \$slots->actionsSlot\(\) \?>/.test(toSnippet(boundStepper, 'stepper', { naming: KIRBY, library: { ...shapes, Stepper: boundStepper } })));
{
  const r = toSnippet({ component: 'Pager', props: { page: { type: 'string', default: '1', figma: 'Page', sets: ['t'] }, site: { type: 'boolean', default: false, figma: 'Site' } }, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root' } } }, 'pager', { naming: KIRBY, library: {} });
  ok('Kirby: a prop named as a variable Kirby hands every snippet is renamed, never read as Kirby\'s', /\$pageOption = \$pageOption \?\? '1';/.test(r) && /\$siteOption/.test(r) && !/\$page\b/.test(r));
}
ok('Kirby: its mapping takes the args by the snippet\'s names, and is the web component\'s where the two agree', JSON.stringify(toParity(library.Button, 'button', { naming: KIRBY, library, framework: 'kirby' })) === JSON.stringify(toParity(library.Button, 'button', { naming: KIRBY, library, framework: 'web-components' })));
ok('Kirby: the prefix is one word and a hyphen, the scaffold\'s snippet folder and helper', /one word/.test(namingFault('kirby', { kind: 'element', prefix: 'my-ds-' })) && /element/.test(namingFault('kirby', CLASS)) && namingFault('kirby', KIRBY) === null);
const gallery = toGallery(library.Button, { library });
ok('Kirby: the gallery\'s story file offers a control for each value and each yes-or-no, at its default', /'size' => \['type' => 'select', 'options' => \['sm', 'md'\], 'default' => 'md'\]/.test(gallery) && /'showIcon' => \['type' => 'boolean', 'default' => false\]/.test(gallery) && /'tier'     => 'Native interactive'/.test(gallery));
if (!hasPhp) ok('PHP is here to lint and render the snippets (none found: install PHP)', false);
else {
  const dir = snippets(Object.values(library).map((c) => [c.folder, c]));
  try {
    ok('Kirby: every sample snippet and story file parses', Object.values(library).every((c) => lints(path.join(dir, c.folder, `${c.folder}.php`)) && (fs.writeFileSync(path.join(dir, 'g.php'), toGallery(c, { library })), lints(path.join(dir, 'g.php')))));
    // a PHP string closed early, a tag closed and another opened, a comment ended: run, any would shout
    const RUN = `\\'.strtoupper('pwned').'`, TAG = "?><?php echo strtoupper('pwned'); ?>", END = "*/ echo strtoupper('pwned'); /*";
    const loud = { component: `Loud ${END}`, props: {
      label: { type: 'string', default: `${RUN}${TAG}`, figma: 'Label', sets: ['label'] },
      tone: { type: 'enum', values: ['a', RUN], default: RUN, figma: 'Tone' },
      count: { type: 'number', default: `0; echo strtoupper('pwned');`, figma: `Count ${END}` },
      title: { type: 'string', default: TAG, figma: `Title ${END}`, sets: ['note'] },
    }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'x' }, note: { kind: 'text', parent: 'root', content: TAG }, mark: { kind: 'instance', component: `Icon/${TAG}${END}`, parent: 'root' } } };
    fs.mkdirSync(path.join(dir, 'loud'));
    fs.writeFileSync(path.join(dir, 'loud', 'loud.php'), toSnippet(loud, 'loud', { naming: KIRBY, library: {} }));
    fs.writeFileSync(path.join(dir, 'loud', 'loud.stories.php'), toGallery(loud, {}));
    const [said] = render(dir, [['loud', {}]]);
    const story = execFileSync('php', ['-r', `var_export(require ${phpQuote(path.join(dir, 'loud', 'loud.stories.php'))});`], { encoding: 'utf8' });
    ok('Kirby: words from the design never close a string, a tag or a comment: nothing they say runs', lints(path.join(dir, 'loud', 'loud.php')) && !said.includes('PWNED') && !story.includes('PWNED') && said.includes('strtoupper'), said);
    fs.mkdirSync(path.join(dir, 'quotes-field'));
    fs.writeFileSync(path.join(dir, 'quotes-field', 'quotes-field.php'), toSnippet(evil, 'quotes-field', { naming: KIRBY, library: {} }));
    const [empty, filled] = render(dir, [['quotes-field', {}], ['quotes-field', { value: 'Ada', attrs: { autocomplete: 'name' } }]]);
    // covers markup: text-input
    ok('Kirby: a text entry is one input, its value the snippet\'s own and there only when given, the caller\'s attrs on it', /<input data-part="input" placeholder="[^"]*"( |>)/.test(empty) && !/ value=/.test(empty) && /<input [^>]* value="Ada"[^>]* autocomplete="name">/.test(filled), `${empty}\n${filled}`);
    const [evilSaid] = render(dir, [['button', { label: EVIL }]]);
    ok('Kirby: words given it are text, never markup', !/<img/.test(evilSaid) && evilSaid.includes('&lt;img'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function phpQuote(s) { return `'${s.replace(/[\\']/g, (m) => `\\${m}`)}'`; }

/* ── the web components in Chrome ── */
if (!fs.existsSync(findChrome())) ok('Chrome is here to render the web components in (none found: install Chrome, the one browser these tests use)', false);
else {
  // the page: each component's markup, its generated sheet, and the sample's tokens as custom properties
  const tokens = JSON.parse(fs.readFileSync(path.join(SAMPLE, 'tokens.json'), 'utf8'));
  const vars = [];
  for (const col of Object.values(tokens.collections)) for (const [name, v] of Object.entries(col.values[col.modes[0]])) vars.push(`${cssName('', name)}: ${typeof v === 'number' ? (/opacity/i.test(name) ? v : `${v}px`) : v};`);
  for (const t of tokens.textStyles) { const b = cssName('', t.name); vars.push(`${b}-font-family: ${t.family};`, `${b}-font-size: ${t.size}px;`, `${b}-font-weight: ${t.weight};`, `${b}-line-height: ${t.lineHeight}px;`, `${b}-letter-spacing: ${t.letterSpacing}px;`); }
  const files = siteFiles(library, { tokensCss: `:root { ${vars.join(' ')} }` });
  const css = files['all.css'];
  const site = await serveSite(files);
  const browser = await launch({});
  try {
    const tab = await attach(await newPage(browser.endpoint));
    await navigate(tab, `${site.url}index.html`);
    for (let i = 0; i < 50 && !(await tab.evaluate('!!window.ready')); i++) await new Promise((r) => setTimeout(r, 100));
    ok('every generated web component loads as a module, through the one helper', await tab.evaluate('Object.values(window.R).every((f) => typeof f === "function")'), tab.trouble.join('\n'));
    // the probe below reads a token as the sheet does, so a misnamed one would agree with itself: every token the sheets
    // name must be one the token build defines (the component's own knobs, --ds-*, are the caller's to set)
    const named = [...new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]).filter((v) => !v.startsWith('--ds-')))];
    const undefinedTokens = await tab.evaluate(`${JSON.stringify(named)}.filter((v) => !getComputedStyle(document.documentElement).getPropertyValue(v))`);
    ok(`every token the generated sheets name (${named.length}) is one the token build defines`, named.length > 0 && undefinedTokens.length === 0, undefinedTokens.join(', '));
    // what a part is drawn as and what the sheet does to it, held to what the contract draws there: each declaration
    // to-code writes is set on a probe beside the part, and the part's computed value must be the probe's
    const LAYOUT = /^(width|height|inline-size|block-size|min-|max-|flex|order|align-self|inset|top|left|right|bottom|position|translate|z-index|margin|overflow|aspect-ratio)/;
    const compare = `(sel, decls) => { const el = document.querySelector(sel); if (!el) return ['missing']; const probe = document.createElement('x-probe'); el.parentElement.append(probe); const wrong = [];
      // all of them at once, as the sheet sets them: a unitless line-height reads the font-size beside it
      for (const [p, v] of decls) probe.style.setProperty(p, v);
      const longs = (p, v) => { const s = document.createElement('x-probe').style; s.setProperty(p, v); return [...s]; };
      for (const [p, v] of decls) for (const l of longs(p, v)) { if (${LAYOUT}.test(l)) continue; const a = getComputedStyle(el).getPropertyValue(l), b = getComputedStyle(probe).getPropertyValue(l); if (a !== b) wrong.push(l + ': ' + a + ' where the contract draws ' + b); }
      probe.remove(); return wrong; }`;
    let parts = 0, styled = 0, combos = 0, unshown = 0;
    // each combination's tree as the web component built it, to hold the Kirby snippet to (below)
    const trees = [];
    const wrong = [];
    for (const c of Object.values(library)) {
      const nm = namer(c.folder, ELEMENT), props = propsOf(c, library), byKey = new Map(props.map((x) => [x.key, x]));
      const dflt = variantDefaults(c), all = partsOf(c), entry = entryOf(c);
      for (const m of combinations(c)) {
        const full = { ...dflt, ...m };
        const pointer = Object.entries(full).find(([k, v]) => ((c.props[k] || {}).pointer || []).includes(v));
        const args = {};
        let drawable = true;
        for (const [k, v] of Object.entries(full)) { const x = byKey.get(k); if (entry && k === entry.flag) { if (v === entry.on) args.value = 'Value'; } else if (x) args[x.name] = v; else if (!pointer || k !== pointer[0]) drawable = drawable && v === (c.props[k] || {}).default; }
        if (pointer) args[byKey.get(pointer[0]) ? byKey.get(pointer[0]).name : '_'] = c.props[pointer[0]].default;
        // a disabled control takes neither hover nor focus, in the browser or in the sheet: a combination no page shows
        if (pointer && Object.keys(full).some((k) => /^disabled$/i.test(k) && full[k] === true)) { unshown++; continue; }
        if (!drawable) continue;
        combos++;
        await tab.evaluate(`document.getElementById('stage').replaceChildren(window.R[${JSON.stringify(c.folder)}](${JSON.stringify(args)}))`);
        // (a pointer state with no name in code is handed as `_`, which reaches the host as an attribute: the sweep's own)
        if (!('_' in args)) trees.push([c.folder, args, await tab.evaluate(`(${CANON})(document.getElementById('stage').firstChild)`)]);
        if (pointer) await forceState(tab, [{ selector: partSelector(c, nm, 'root'), pseudo: { hover: 'hover', focus: 'focus-visible', press: 'active' }[pointer[1]] }]);
        const there = new Set(Object.keys(expand(c, full)));
        for (const part of all.values()) {
          // what a pointer state adds or takes away is the stylesheet's or a gap; a field's two texts are its one input
          if (part.id === 'root' || part.inside || part.ring || part.slotted || part.pointerOnly || (pointer && part.pointerGone) || (entry && (part.id === entry.value || part.id === entry.placeholder))) continue;
          // (drawn: held in the markup and shown; a part the markup holds for a pointer state alone, partsOf's pointerHeld,
          // is hidden by the sheet elsewhere)
          const got = await tab.evaluate(`((e) => !!e && getComputedStyle(e).display !== 'none')(document.querySelector(${JSON.stringify(partSelector(c, nm, part.id, part, library))}))`);
          parts++;
          if (there.has(part.id) !== got) wrong.push(`${c.component} at ${JSON.stringify(m)}: ${part.id} ${got ? 'drawn where the contract draws none' : 'missing'}`);
        }
        for (const [id, { decls }] of Object.entries(drawn(c, full))) {
          const part = all.get(id.split('::')[0]);
          if (id.includes('/*') || id.includes('::') || (part && (part.inside || part.slotted || part.pointerOnly || part.ring || (pointer && part.pointerGone)))) continue;
          const said = await tab.evaluate(`(${compare})(${JSON.stringify(partSelector(c, nm, id, part, library))}, ${JSON.stringify([...decls].map(([p, d]) => [p, d.v]))})`);
          styled++;
          if (said.length) wrong.push(`${c.component} at ${JSON.stringify(m)}: ${id}: ${said.join('; ')}`);
        }
      }
    }
    ok('the sweep measured something: combinations, parts and declarations', combos > 0 && parts > 0 && styled > 0);
    ok(`each web component draws each part where its contract does (${parts} part-combinations) and styled as it draws it (${styled} parts' declarations), at ${combos} combinations, pointer states forced (${unshown} a disabled control's hover or focus, which no page shows)`, wrong.length === 0, wrong.slice(0, 8).join('\n'));

    // the Kirby snippet, rendered by PHP at the same combinations, is the web component's tree: so what the sweep above
    // proves of one, it proves of the other (the whitespace between elements aside, which a flex box ignores)
    if (hasPhp) {
      const dir = snippets(Object.values(library).map((c) => [c.folder, c]));
      try {
        const html = render(dir, trees.map(([folder, args]) => [folder, args]));
        const off = [];
        for (let i = 0; i < trees.length; i++) {
          const got = await tab.evaluate(`(() => { const s = document.getElementById('stage'); s.innerHTML = ${JSON.stringify(html[i])}; return (${CANON})(s.firstElementChild); })()`);
          // (the one thing a snippet takes no markup for, which the web component passes into a placed component's
          // part: the holder's design's name for a layer it swaps in, data-figma-name, a reading hook that draws nothing;
          // the snippet of the component that places it says that part's own gap instead, so a tree differing only there is
          // the same where, for each name taken away, one of its components' snippets says that part's gap)
          const bare = (t) => t.replace(/ data-figma-name="[^"]*"/g, ''), key = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
          const src = fs.readdirSync(dir).filter((f) => new RegExp(`<ds-${f}[\\s>]`).test(trees[i][2])).map((f) => fs.readFileSync(path.join(dir, f, `${f}.php`), 'utf8')).join('\n');
          const said = new Set([...src.matchAll(/frontend-build: (.+?): drawn here inside .+?, which has no prop for it/g)].map((x) => key(x[1])));
          const taken = [...trees[i][2].matchAll(/ data-figma-name="([^"]*)"/g)].map((x) => x[1]).filter((x) => !got.includes(`data-figma-name="${x}"`));
          if (got !== trees[i][2] && !(bare(got) === bare(trees[i][2]) && taken.length && taken.every((x) => said.has(key(x))))) off.push(`${trees[i][0]} at ${JSON.stringify(trees[i][1])}:\n  web component ${trees[i][2]}\n  snippet       ${got}`);
        }
        ok(`each Kirby snippet renders its web component's tree, element for element, attribute for attribute, word for word, at all ${trees.length} combinations`, trees.length > 0 && off.length === 0, off.slice(0, 3).join('\n'));
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    }

    // the button as a person and a screen reader meet it
    const ax = async (sel) => { const { root } = await tab.send('DOM.getDocument', { depth: 0 }); const { nodeId } = await tab.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); const { nodes } = await tab.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false }); return nodes[0]; };
    const show = (folder, args = {}, host = {}) => tab.evaluate(`(() => { window.clicks = 0; document.getElementById('stage').replaceChildren(window.R[${JSON.stringify(folder)}](Object.assign(${JSON.stringify(args)}, { onClick: () => window.clicks++ }), ${JSON.stringify(host)})); })()`);
    await show('button', { label: 'Save', 'aria-describedby': 'hint' }, { 'data-part': 'action' });
    const node = await ax('ds-button > button');
    // covers markup: button
    // covers kb: code-a11y.accessible-names-and-descriptions.1
    ok('the button is a button named by its label, to a screen reader', node.role.value === 'button' && node.name.value === 'Save');
    // covers markup: button
    // covers kb: code-a11y.accessible-names-and-descriptions.6
    ok('the first argument\'s other values reach the native button, the second\'s the host', await tab.evaluate(`document.querySelector('ds-button > button').getAttribute('aria-describedby') === 'hint' && document.querySelector('ds-button').dataset.part === 'action'`));
    // covers markup: button
    // covers kb: code-a11y.aria-the-first-rule-and-when-it-is.3
    ok('the native button is the one tab stop: the host has no tabindex and no role', await tab.evaluate(`(() => { const h = document.querySelector('ds-button'); return !h.hasAttribute('tabindex') && !h.hasAttribute('role') && h.tabIndex === -1 && h.querySelector('button').tabIndex === 0; })()`));
    // covers markup: button
    ok('a click on it runs the handler it was given, once', await tab.evaluate(`(() => { document.querySelector('ds-button > button').click(); return window.clicks === 1; })()`));
    await show('button', { state: 'loading' });
    // covers markup: button
    // covers kb: code-a11y.keyboard-access-and-modified-clicks.8
    ok('busy, it stays focusable and refuses its action', await tab.evaluate(`(() => { const b = document.querySelector('ds-button > button'); b.focus(); b.click(); return document.activeElement === b && !b.disabled && b.getAttribute('aria-disabled') === 'true' && window.clicks === 0; })()`) && (await ax('ds-button > button')).name.value === 'Label');
    await show('button', { disabled: true });
    // covers markup: button
    // covers kb: code-a11y.hidden-content.6
    ok('disabled, it is the native button\'s own, out of the tab order', await tab.evaluate(`(() => { const b = document.querySelector('ds-button > button'); b.focus(); return b.disabled && document.activeElement !== b; })()`));
    await show('button', {}, { hidden: true });
    // covers markup: button
    // covers kb: code-a11y.hidden-content.3
    ok('a hidden host hides its button, though the host has no box of its own (code-standard rule 17)', await tab.evaluate(`!document.querySelector('ds-button > button').checkVisibility()`));
    await show('button', { label: EVIL });
    // covers markup: button
    ok('words given it are text, never markup: nothing they say is parsed or run', await tab.evaluate(`!document.querySelector('#stage img') && !window.__xss && document.querySelector('ds-button [data-part="label"]').textContent === ${JSON.stringify(EVIL)}`));
    await tab.evaluate(`document.getElementById('stage').replaceChildren(window.R['contact-card']({ name: ${JSON.stringify(EVIL)} }))`);
    ok('and so in a component that places others', await tab.evaluate(`!document.querySelector('#stage img') && document.querySelector('#stage').textContent.includes(${JSON.stringify(EVIL)})`));

    { // a layer drawn into a placed component's part (another library's tile swapped into its slot), its glyph pinned
      // out of the flow and scaled with its frame: the frame is the box it is placed in, so it is the frame's size where
      // the frame is, never the page's (an icon tile's glyph read 756 by 469 at -20, -50, 2026-11-28)
      const cell = { component: 'Cell', folder: 'cell', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 200, height: 40 }, slot: { kind: 'instance', parent: 'root', component: 'Tile', width: 'hug', height: 'hug', order: 0 } }, variants: [] };
      const holder = { component: 'Holder', folder: 'holder', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, cell: { kind: 'instance', parent: 'root', component: 'Cell', width: 200, height: 40 },
        'cell/slot': { kind: 'instance', parent: 'cell', component: 'Other tile', layout: { direction: 'row', padding: { top: 5, end: 5, bottom: 5, start: 5 } }, width: 'hug', height: 'hug' },
        'cell/slot/icon': { kind: 'container', parent: 'cell/slot', width: 14, height: 14, order: 0 },
        'cell/slot/icon/glyph': { kind: 'graphic', parent: 'cell/slot/icon', width: 14, height: 14, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#000', order: 0 } }, variants: [] };
      const s2 = await serveSite(siteFiles({ Cell: cell, Holder: holder }, { tokensCss: '' }));
      try {
        await navigate(tab, `${s2.url}index.html`);
        for (let i = 0; i < 50 && !(await tab.evaluate('!!window.ready')); i++) await new Promise((r) => setTimeout(r, 100));
        const got = JSON.parse(await tab.evaluate(`(() => { document.getElementById('stage').replaceChildren(window.R.holder({})); const g = document.querySelector('[data-part="glyph"]'), r = g.getBoundingClientRect(), p = g.parentElement.getBoundingClientRect(); return JSON.stringify([r.x - p.x, r.y - p.y, r.width, r.height]); })()`));
        ok('a glyph pinned and scaled inside a frame drawn into a placed component\'s part is placed in that frame, its size', JSON.stringify(got) === '[0,0,14,14]', JSON.stringify(got));
      } finally { await s2.close(); }
    }
    { // a button's parts are spans (phrasing, inside the <button>): a frame of no auto layout in a box that lays out
      // none either (an icon's mark) is a box all the same, its size kept, and its glyph scaled inside it (a button's icon
      // glyph read 0 by 0, 2026-11-28)
      const btn = { component: 'Button', folder: 'button', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } },
        mark: { kind: 'instance', parent: 'root', component: 'Image', width: 16, height: 16, order: 0 },
        'mark/icon': { kind: 'container', parent: 'mark', width: 14, height: 14, order: 0 },
        'mark/icon/glyph': { kind: 'graphic', parent: 'mark/icon', width: 14, height: 14, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#000', order: 0 } }, variants: [] };
      PROJECTS.recordSettings(btn, { ...HOUSE, elements: { Button: 'button' } });
      const s3 = await serveSite(siteFiles({ Button: btn }, { tokensCss: '' }));
      try {
        await navigate(tab, `${s3.url}index.html`);
        for (let i = 0; i < 50 && !(await tab.evaluate('!!window.ready')); i++) await new Promise((r) => setTimeout(r, 100));
        const got = JSON.parse(await tab.evaluate(`(() => { document.getElementById('stage').replaceChildren(window.R.button({})); const g = document.querySelector('[data-part="glyph"]'), r = g.getBoundingClientRect(), p = g.parentElement.getBoundingClientRect(); return JSON.stringify([g.parentElement.tagName, p.width, p.height, r.width, r.height]); })()`));
        ok('a button\'s frame of no auto layout, a span in a box that lays out none, keeps its size, and its glyph scales in it', JSON.stringify(got) === '["SPAN",14,14,14,14]', JSON.stringify(got));
      } finally { await s3.close(); }
    }
    { // code-standard rule 5 (S2 F31): an override inside a placed component, set through its hooks, draws as the crossing
      // rule did: the outer's value two deep over the middle one's own (its forward; the markup also passes that one on
      // the part, so the bare elements are drawn too, as markup written by hand), each one alone its own, a background
      // the instance takes away none; and the CSS it stands on, in this Chrome: an empty custom property substitutes
      // nothing, so the property draws as unset (https://www.w3.org/TR/css-variables-1/#guaranteed-invalid), and a var()'s
      // fallback of revert-layer gives the layer below's value (https://drafts.csswg.org/css-values-5/#substitution)
      const dot = { contract: 1, component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', background: 'C/a', width: 4, height: 4 } }, variants: [] };
      const row = { contract: 1, component: 'Row', folder: 'row', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', with: {} }, 'dot/mark': { kind: 'graphic', parent: 'dot', background: 'C/b', width: 4, height: 4 } }, variants: [] };
      const bar = { contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container' }, row: { kind: 'instance', parent: 'root', component: 'Row', with: {} }, 'row/dot': { kind: 'instance', parent: 'row', component: 'Dot', with: {} }, 'row/dot/mark': { kind: 'graphic', parent: 'row/dot', background: 'C/c', width: 4, height: 4 } }, variants: [] };
      const bare = { contract: 1, component: 'Bare', folder: 'bare', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', with: {} }, 'dot/mark': { kind: 'graphic', parent: 'dot', background: 'none', width: 4, height: 4 } }, variants: [] };
      const lib5 = { Dot: dot, Row: row, Bar: bar, Bare: bare };
      const files = siteFiles(lib5, { tokensCss: ':root { --c-a: rgb(1, 1, 1); --c-b: rgb(2, 2, 2); --c-c: rgb(3, 3, 3); }' });
      const s5 = await serveSite(files);
      try {
        await navigate(tab, `${s5.url}index.html`);
        for (let i = 0; i < 50 && !(await tab.evaluate('!!window.ready')); i++) await new Promise((r) => setTimeout(r, 100));
        const got = JSON.parse(await tab.evaluate(`(() => { const out = {}; for (const f of ['dot', 'row', 'bar', 'bare']) { document.getElementById('stage').replaceChildren(window.R[f]({})); out[f] = getComputedStyle(document.querySelector('[data-part="mark"]')).backgroundColor; }
          document.getElementById('stage').innerHTML = '<ds-bar><ds-row data-part="row"><ds-dot data-part="dot"><span data-part="mark"></span></ds-dot></ds-row></ds-bar>'; out.hand = getComputedStyle(document.querySelector('[data-part="mark"]')).backgroundColor;
          const st = document.createElement('style'); st.textContent = '@layer lo, hi; @layer lo { #p1 { color: rgb(9, 9, 9); } } @layer hi { #p1 { color: var(--nope, revert-layer); } #p2 { --e: ; background-color: rgb(5, 5, 5); background-color: var(--e, rgb(7, 7, 7)); } }';
          document.head.append(st); document.getElementById('stage').innerHTML = '<i id="p1"></i><i id="p2"></i>';
          out.revert = getComputedStyle(document.getElementById('p1')).color; out.empty = getComputedStyle(document.getElementById('p2')).backgroundColor; st.remove(); return JSON.stringify(out); })()`));
        ok('a placed component\'s hooks draw as its placer\'s override did: two deep the outer\'s, each alone its own, one taken away none; an empty hook unset, a revert-layer fallback the layer below\'s',
          got.dot === 'rgb(1, 1, 1)' && got.row === 'rgb(2, 2, 2)' && got.bar === 'rgb(3, 3, 3)' && got.hand === 'rgb(3, 3, 3)' && got.bare === 'rgba(0, 0, 0, 0)' && got.revert === 'rgb(9, 9, 9)' && got.empty === 'rgba(0, 0, 0, 0)', JSON.stringify(got));
        ok('…and no rule of the sheets goes past a placed instance\'s element', !/\[data-part="(dot|row)"\] > /.test(files['all.css'].replace(/\/\*[\s\S]*?\*\//g, '')), files['all.css']);
      } finally { await s5.close(); }
    }
    { // (review, 2026-12-11) a hook reaches only the instance it is meant for: two deep, the middle's other instance of the
      // inner component keeps its own; one copy of a placed component's part is set alone; and a placed instance's own fill
      // inside it is its component's root's, the rest of that root's own look kept. Drawn by the generated markup and by
      // bare elements (the sheets alone); a fill on that copy is the placing component's own placement rule's, which outweighs
      // its root's, set through a hook that rule reads (a project's option pills, 2026-12-11)
      const dot = { contract: 1, component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', padding: { top: 2, end: 2, bottom: 2, start: 2 } }, background: 'C/a' }, mark: { kind: 'graphic', parent: 'root', background: 'C/a', width: 4, height: 4 } }, variants: [] };
      const row = { contract: 1, component: 'Row', folder: 'row', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, dot: { kind: 'instance', parent: 'root', component: 'Dot', order: 0, with: {} }, end: { kind: 'instance', parent: 'root', component: 'Dot', order: 1, with: {} } }, variants: [] };
      const bar = { contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container' }, row: { kind: 'instance', parent: 'root', component: 'Row', with: {} }, 'row/dot': { kind: 'instance', parent: 'row', component: 'Dot', order: 0, with: {} }, 'row/dot/mark': { kind: 'graphic', parent: 'row/dot', background: 'C/c', width: 4, height: 4 }, 'row/end': { kind: 'instance', parent: 'row', component: 'Dot', order: 1, with: {} } }, variants: [] };
      const cell = { kind: 'container', parent: 'root', width: 6, height: 6, background: 'C/a' };
      const week = { contract: 1, component: 'Week', folder: 'week', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 200 }, day: { ...cell, order: 0 }, day_2: { ...cell, order: 1 }, slot: { kind: 'instance', parent: 'root', component: 'Dot', order: 2, with: {}, width: 30 }, slot_2: { kind: 'instance', parent: 'root', component: 'Dot', order: 3, with: {}, width: 30 } }, variants: [] };
      const cal = { contract: 1, component: 'Cal', folder: 'cal', props: {}, anatomy: { root: { kind: 'container' }, week: { kind: 'instance', parent: 'root', component: 'Week', with: {} }, 'week/day': { ...cell, parent: 'week', order: 0 }, 'week/day_2': { ...cell, parent: 'week', order: 1, background: 'C/c' },
        'week/slot': { kind: 'instance', parent: 'week', component: 'Dot', order: 2, with: {}, width: 30 }, 'week/slot_2': { kind: 'instance', parent: 'week', component: 'Dot', order: 3, with: {}, background: 'C/c', width: 'fill' } }, variants: [] };
      const lib7 = { Dot: dot, Row: row, Bar: bar, Week: week, Cal: cal };
      const files = siteFiles(lib7, { tokensCss: ':root { --c-a: rgb(1, 1, 1); --c-c: rgb(3, 3, 3); }' });
      const s7 = await serveSite(files);
      try {
        await navigate(tab, `${s7.url}index.html`);
        for (let i = 0; i < 50 && !(await tab.evaluate('!!window.ready')); i++) await new Promise((r) => setTimeout(r, 100));
        const got = JSON.parse(await tab.evaluate(`(() => { const st = document.getElementById('stage'), bg = (q) => getComputedStyle(st.querySelector(q)).backgroundColor, pad = (q) => getComputedStyle(st.querySelector(q)).paddingTop;
          const out = {};
          for (const [k, html] of [['made', null], ['bare', '<ds-bar><ds-row data-part="row"><ds-dot data-part="dot"><span data-part="mark"></span></ds-dot><ds-dot data-part="end"><span data-part="mark"></span></ds-dot></ds-row></ds-bar>']]) {
            if (html) st.innerHTML = html; else st.replaceChildren(window.R.bar({}));
            out[k + 'Bar'] = [bg('[data-part="dot"] [data-part="mark"]'), bg('[data-part="end"] [data-part="mark"]')]; }
          for (const [k, html] of [['made', null], ['bare', '<ds-cal><ds-week data-part="week"><span data-part="day"></span><span data-part="day-2"></span><ds-dot data-part="slot"><span data-part="mark"></span></ds-dot><ds-dot data-part="slot"><span data-part="mark"></span></ds-dot></ds-week></ds-cal>']]) {
            if (html) st.innerHTML = html; else st.replaceChildren(window.R.cal({}));
            const days = st.querySelectorAll('[data-part^="day"]'), slots = st.querySelectorAll('ds-dot');
            out[k + 'Cal'] = [...[...days].map((d) => getComputedStyle(d).backgroundColor), ...[...slots].map((d) => getComputedStyle(d).backgroundColor), ...[...slots].map((d) => getComputedStyle(d).paddingTop), ...[...slots].map((d) => getComputedStyle(d).flexGrow)]; }
          return JSON.stringify(out); })()`));
        const bar2 = ['rgb(3, 3, 3)', 'rgb(1, 1, 1)'], cal2 = ['rgb(1, 1, 1)', 'rgb(3, 3, 3)', 'rgb(1, 1, 1)', 'rgb(3, 3, 3)', '2px', '2px', '0', '1'];
        ok('a hook reaches only the instance it is meant for: two deep the middle\'s other instance keeps its own, one copy set alone, a placed instance\'s own fill its root\'s with the rest of its look kept',
          [got.madeBar, got.bareBar].every((x) => JSON.stringify(x) === JSON.stringify(bar2)) && [got.madeCal, got.bareCal].every((x) => JSON.stringify(x) === JSON.stringify(cal2)), JSON.stringify(got));
      } finally { await s7.close(); }
    }
    { // the hand-written markup guard: markup a project writes itself with the generated class-named sheets draws as it did
      // before the hooks. A placed tag's text takes its card's override, a tag alone its own, and a hook its part draws
      // nothing for itself (colour here) leaves what a layer below gives it (the project's base rule here), never the
      // body's it would inherit under `unset`
      const tag = { contract: 1, component: 'Tag', folder: 'tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, text: { kind: 'container', parent: 'root', width: 10, height: 10, background: 'C/a' } }, variants: [] };
      const card = { contract: 1, component: 'Card', folder: 'card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tag: { kind: 'instance', parent: 'root', component: 'Tag', with: {} }, 'tag/text': { kind: 'text', parent: 'tag', width: 10, height: 10, background: 'C/b', color: 'C/c' } }, variants: [] };
      const library = { Tag: tag, Card: card }, naming = { kind: 'class', prefix: 'ds-', part: '__' };
      const css = `${BASE_CSS}@layer tokens { :root { --c-a: rgb(1, 1, 1); --c-b: rgb(2, 2, 2); --c-c: rgb(3, 3, 3); } }\n@layer base { .ds-tag__text { color: rgb(9, 9, 9); } }\n${toCss(tag, 'tag', { naming, library })}${toCss(card, 'card', { naming, library })}`;
      const s6 = await serveSite({ 'index.html': `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="all.css"></head><body style="color: rgb(200, 0, 0)"><div class="ds-card"><div class="ds-card__tag ds-tag"><button class="ds-tag__text" id="in"></button></div></div><div class="ds-tag"><button class="ds-tag__text" id="alone"></button></div><script>window.ready = true;</script></body></html>`, 'all.css': css });
      try {
        await navigate(tab, `${s6.url}index.html`);
        for (let i = 0; i < 50 && !(await tab.evaluate('!!window.ready')); i++) await new Promise((r) => setTimeout(r, 100));
        const got = JSON.parse(await tab.evaluate(`JSON.stringify(['in', 'alone'].map((x) => { const s = getComputedStyle(document.getElementById(x)); return [s.backgroundColor, s.color]; }))`));
        ok('hand-written markup with the generated sheets: a placed part takes its placer\'s override through the hooks, one alone its own, and a hook its part draws nothing for leaves a lower layer\'s colour',
          JSON.stringify(got) === JSON.stringify([['rgb(2, 2, 2)', 'rgb(3, 3, 3)'], ['rgb(1, 1, 1)', 'rgb(9, 9, 9)']]), JSON.stringify([got, css]));
      } finally { await s6.close(); }
    }
  } finally { await browser.close(); await site.close(); }
}

// a value a variant sets on a placed component goes with this component's props: a flag that follows one is that prop,
// any other a choice by them; a variant at a prop code has no name for leaves the base's
{
  const check = { contract: 1, component: 'Check', props: { selected: { type: 'boolean', default: false, figma: 'Selected' }, tone: { type: 'enum', values: ['plain', 'loud'], figmaValues: ['Plain', 'Loud'], default: 'plain', figma: 'Tone' } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { tone: 'loud' }, set: { 'root.background': 'C/loud' } }] };
  const row = { contract: 1, component: 'Row', props: { on: { type: 'boolean', default: false, figma: 'On' }, size: { type: 'enum', values: ['s', 'l'], figmaValues: ['S', 'L'], default: 's', figma: 'Size' }, state: { type: 'enum', role: 'interaction', values: ['rest', 'hover'], figmaValues: ['Rest', 'Hover'], default: 'rest', figma: 'State', pointer: ['hover'] } },
    anatomy: { root: { kind: 'container' }, check: { kind: 'instance', parent: 'root', component: 'Check', with: { Selected: 'False', Tone: 'Plain' } } },
    variants: [{ when: { size: 'l' }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { state: 'hover' }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { on: true }, set: { 'check.with': { Selected: 'True', Tone: 'Plain' } } }] };
  const lib = { Check: { ...check, folder: 'check' }, Row: { ...row, folder: 'row' } };
  const r = toReact(lib.Row, 'row', { naming: CLASS, library: lib }), w = toElement(lib.Row, 'row', { naming: ELEMENT, library: lib });
  ok('a flag a variant sets on a placed component follows the prop that sets it', /<Check [^>]*selected=\{on\}/.test(r) && /placed\(parts\["[^"]*"\], renderCheck, \{ selected: on,/.test(w));
  ok('any other value a variant sets is a choice by the props, a later layer first, the base\'s elsewhere, and a pointer state\'s is not the markup\'s', /tone=\{on \? "plain" : \(\(size === "l"\) \? "loud" : "plain"\)\}/.test(r) && !/state ===/.test(r));
  // overlapping variants resolve as the props do: a later one over an earlier, so a pair outranks the one it narrows, and
  // one that gives back the base's value still outranks what it follows
  const pair = { ...lib.Row, variants: [{ when: { size: 'l' }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { size: 'l', on: true }, set: { 'check.with': { Selected: 'False', Tone: 'Plain' } } }] };
  const rp = toReact(pair, 'row', { naming: CLASS, library: { ...lib, Row: pair } });
  ok('a later variant outranks an earlier one it overlaps, even one that gives back the base\'s value', /tone=\{\(on && size === "l"\) \? "plain" : \(\(?size === "l"\)? \? "loud" : "plain"\)\}/.test(rp));
  // the combinations stack, the more specific last (layers.mjs expand): one that holds and states nothing on the placed
  // component never shadows a more specific one that does
  const combo = { ...lib.Row, variants: [{ when: { on: true }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { size: 'l' }, combination: true, set: { 'root.opacity': 0.5 } }, { when: { size: 'l', on: true }, combination: true, set: { 'check.with': { Selected: 'True', Tone: 'Loud' } } }] };
  const rc = toReact(combo, 'row', { naming: CLASS, library: { ...lib, Row: combo } });
  ok('a combination that holds and states nothing on a placed component leaves it to a more specific one that does', /selected=\{\(on && size === "l"\) \? true : false\}/.test(rc), rc);
  // a more specific combination that adds the instance again with no `with` draws it at its own defaults there, never
  // at what a less specific one gives it (the add replaces the part whole)
  const readd = { ...lib.Row, variants: [{ when: { size: 'l' }, combination: true, set: { 'check.with': { Selected: 'True', Tone: 'Loud' } } }, { when: { size: 'l', on: true }, combination: true, add: { check: { ...lib.Row.anatomy.check, with: undefined } } }] };
  const rr = toReact(readd, 'row', { naming: CLASS, library: { ...lib, Row: readd } });
  ok('a more specific combination that adds a placed component again with no with gives it its defaults there', /tone=\{\(on && size === "l"\) \? undefined : \(\(size === "l"\) \? "loud" : "plain"\)\}/.test(rr), (rr.match(/tone=\{[^}]*\}/) || [rr])[0]);
  // a layer's with replaces the one before it whole: what it leaves out is the placed component's default there
  const cleared = { ...lib.Row, variants: [{ when: { size: 'l' }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { on: true }, set: { 'check.with': { Selected: 'True' } } }] };
  ok('a later layer\'s with that leaves a prop out gives that prop back to the placed component\'s default', /tone=\{on \? undefined : \(\(size === "l"\) \? "loud" : "plain"\)\}/.test(toReact(cleared, 'row', { naming: CLASS, library: { ...lib, Row: cleared } })));
  // and so does one that leaves out a prop the base leaves to its default too (a reading states no default), a
  // combination's included: the prop an earlier layer gave goes back to the default there
  const unstated = { ...lib.Row, anatomy: { ...lib.Row.anatomy, check: { ...lib.Row.anatomy.check, with: { Selected: 'False' } } }, variants: [{ when: { size: 'l' }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { on: true }, set: { 'check.with': { Selected: 'True' } } }, { when: { size: 'l', on: true }, combination: true, set: { 'check.with': { Selected: 'True' } } }] };
  { const ru = toReact(unstated, 'row', { naming: CLASS, library: { ...lib, Row: unstated } });
    ok('a later layer\'s with that leaves out a prop the base states nothing of gives it back to the placed component\'s default', /tone=\{\(on && size === "l"\) \? undefined : \(on \? undefined : \(\(size === "l"\) \? "loud" : undefined\)\)\}/.test(ru), (ru.match(/tone=\{[^}]*\}/) || [ru])[0]); }
  const reset = { ...lib.Row, variants: [{ when: { size: 'l' }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { on: true }, set: { 'check.with': null } }] };
  ok('a layer that sets with to null draws the placed component at its own defaults there', /tone=\{on \? undefined : \(\(size === "l"\) \? "loud" : "plain"\)\}/.test(toReact(reset, 'row', { naming: CLASS, library: { ...lib, Row: reset } })));
  // a layer at a prop code has no name for, at its default, always holds in the markup: it ends the choice
  const always = { ...lib.Row, variants: [{ when: { on: true }, set: { 'check.with': { Selected: 'False', Tone: 'Loud' } } }, { when: { state: 'rest' }, set: { 'check.with': { Selected: 'True', Tone: 'Plain' } } }] };
  ok('a layer that always holds in the markup outranks what came before it', /selected=\{true\}/.test(toReact(always, 'row', { naming: CLASS, library: { ...lib, Row: always } })) && !/tone=\{on/.test(toReact(always, 'row', { naming: CLASS, library: { ...lib, Row: always } })));
  // a base part one variant takes away and a later one puts back is drawn there too
  const bar = { contract: 1, component: 'Bar', props: { sm: { type: 'boolean', default: false, figma: 'Sm' }, end: { type: 'boolean', default: false, figma: 'End' } }, anatomy: { root: { kind: 'container' }, menu: { kind: 'container', parent: 'root' } },
    variants: [{ when: { sm: true }, remove: ['menu'] }, { when: { sm: true, end: true }, add: { menu: { kind: 'container', parent: 'root' } } }] };
  ok('a base part a later variant puts back is drawn where it does', /\{\(!sm \|\| end\) && \(/.test(toReact(bar, 'bar', { naming: CLASS, library: { Bar: { ...bar, folder: 'bar' } } })));
  // its child the later variant does not put back keeps its own removal
  const bar2 = { ...bar, anatomy: { ...bar.anatomy, 'menu/badge': { kind: 'container', parent: 'menu' } }, variants: [{ when: { sm: true }, remove: ['menu', 'menu/badge'] }, bar.variants[1]] };
  ok('a child of a part put back, that is not put back itself, stays taken away', /\{!sm && \(\s*<div className="ds-bar__badge"/.test(toReact(bar2, 'bar', { naming: CLASS, library: { Bar: { ...bar2, folder: 'bar' } } })));
  // a child an earlier variant adds, gone with its parent's removal, is not revived where a later variant puts the parent
  // back alone (layers' expand prunes it), but is where an add of its own at least as narrow draws it there
  { const tipBar = (own) => ({ ...bar, props: { ...bar.props, tip: { type: 'boolean', default: false, figma: 'Tip', shows: ['menu/tip'] } },
      variants: [{ when: { tip: true }, add: { 'menu/tip': { kind: 'container', parent: 'menu' } } }, ...bar.variants, ...(own ? [{ when: { sm: true, end: true, tip: true }, add: { 'menu/tip': { kind: 'container', parent: 'menu' } } }] : [])] });
    const tipOf = (x) => toReact(x, 'bar', { naming: CLASS, library: { Bar: { ...x, folder: 'bar' } } }).split('\n').find((l) => /\{.*&& \($/.test(l) && /tip/.test(l)) || '';
    const pruned = tipOf(tipBar(false)), kept = tipOf(tipBar(true));
    ok('a child an earlier variant adds is not revived where its parent alone is put back; an add of its own as narrow draws it', /\{tip && !sm && \($/.test(pruned) && /^\s*\{tip && \($/.test(kept), pruned + ' | ' + kept);
    // two down: a box put back by an add of its own where its parent is put back, but not its child an earlier variant adds
    const deep = { ...bar, props: { ...bar.props, tip: { type: 'boolean', default: false, figma: 'Tip' } }, anatomy: { ...bar.anatomy, 'menu/box': { kind: 'container', parent: 'menu' } },
      variants: [{ when: { tip: true }, add: { 'menu/box/tip': { kind: 'container', parent: 'menu/box' } } }, ...bar.variants, { when: { sm: true, end: true }, add: { 'menu/box': { kind: 'container', parent: 'menu' } } }] };
    const deepTip = toReact(deep, 'bar', { naming: CLASS, library: { Bar: { ...deep, folder: 'bar' } } }).split('\n').find((l) => /\{.*&& \($/.test(l) && /tip/.test(l)) || '';
    ok('a child two down, under a box put back by its own add where its parent is, is not revived there', /\{tip && !sm && \($/.test(deepTip), deepTip);
    // and a child added after its parent's removal, in variant order: pruned as it lands, so not revived by the put-back
    const late = { ...tipBar(false), variants: [bar.variants[0], { when: { tip: true }, add: { 'menu/tip': { kind: 'container', parent: 'menu' } } }, bar.variants[1]] };
    const lateTip = tipOf(late);
    ok('a child added after its parent\'s removal is pruned as it lands, never revived where the parent alone is put back', /^\s*\{tip && !sm && \($/.test(lateTip), lateTip);
    // (and one that lands inside a box the same variant adds, under a part an earlier one removed: pruned with that box,
    // never revived where a later variant puts the box back without it — a spacer added with its row)
    const rowed = { ...tipBar(false), variants: [bar.variants[0], { when: { tip: true }, add: { 'menu/row': { kind: 'container', parent: 'menu' }, 'menu/row/tip': { kind: 'container', parent: 'menu/row' } } }, { when: { sm: true, tip: true }, add: { menu: { kind: 'container', parent: 'root' }, 'menu/row': { kind: 'container', parent: 'menu' } } }] };
    const rowedTip = toReact(rowed, 'bar', { naming: CLASS, library: { Bar: { ...rowed, folder: 'bar' } } }).split('\n').filter((l) => /\{.*&& \($/.test(l)).at(-1) || '';
    ok('a child landing in a box its own variant adds, under a part an earlier variant removed, is pruned with that box', /^\s*\{!sm && \($/.test(rowedTip), rowedTip);
    // (the markup's nesting read as each part's condition, every enclosing one held too, set against expand at every
    // combination of the three booleans: the oracle)
    const disagrees = (x, id) => {
      const src = toReact(x, 'bar', { naming: CLASS, library: { Bar: { ...x, folder: 'bar' } } }).split('\n'), conds = [], at = new Map();
      for (const l of src) { const m = /^\s*\{(.*) && \($/.exec(l), n = /className="ds-bar__([\w-]+)"/.exec(l); if (m) conds.push(m[1]); else if (/^\s*\)\}$/.test(l)) conds.pop(); else if (n) at.set(n[1], [...conds]); }
      const out = [];
      for (const sm of [false, true]) for (const tip of [false, true]) for (const end of [false, true]) {
        const there = expand(x, { sm, tip, end }), holds = (cs) => cs.every((cnd) => new Function('sm', 'tip', 'end', `return (${cnd});`)(sm, tip, end));
        if (!!there[id] !== (at.has('tip') && holds(at.get('tip')))) out.push(JSON.stringify({ sm, tip, end }));
      }
      return out;
    };
    // (a variant that takes the box away and adds the child into it: expand removes before it adds, so draws none there,
    // and a later variant putting the box back alone does not revive it)
    const taken = { ...tipBar(false), variants: [{ when: { tip: true }, remove: ['menu'], add: { 'menu/tip': { kind: 'container', parent: 'menu' } } }, { when: { tip: true, end: true }, add: { menu: { kind: 'container', parent: 'root' } } }] };
    ok('a child a variant adds into the box it takes away is drawn by the markup where expand draws it', !disagrees(taken, 'menu/tip').length, disagrees(taken, 'menu/tip').join(' '));
    // (a child landing in a box an earlier variant added, itself pruned as it landed: gone with it, not revived where a
    // later variant puts the box and its parent back alone)
    const chain = { ...tipBar(false), variants: [bar.variants[0], { when: { tip: true }, add: { 'menu/row': { kind: 'container', parent: 'menu' } } }, { when: { end: true }, add: { 'menu/row/tip': { kind: 'container', parent: 'menu/row' } } }, { when: { sm: true, tip: true, end: true }, add: { menu: { kind: 'container', parent: 'root' }, 'menu/row': { kind: 'container', parent: 'menu' } } }] };
    ok('a child landing in a box an earlier variant added and pruned is drawn by the markup where expand draws it', !disagrees(chain, 'menu/row/tip').length, disagrees(chain, 'menu/row/tip').join(' '));
    // (but one a later variant of its own adds there again is back: an action row's margin, at Close off and long)
    const back = { ...late, variants: [bar.variants[0], late.variants[1], { when: { sm: true, tip: true }, add: { menu: { kind: 'container', parent: 'root' } } }, { when: { sm: true, tip: true }, add: { 'menu/tip': { kind: 'container', parent: 'menu' } } }] };
    const backTip = toReact(back, 'bar', { naming: CLASS, library: { Bar: { ...back, folder: 'bar' } } }).split('\n').filter((l) => /\{.*&& \($/.test(l)).at(-1) || '';
    ok('a child pruned as it lands that a later variant of its own adds again is drawn there', /\btip\b/.test(backTip) && !/!/.test(backTip), backTip);
    // (one that covers the prune in part brings it back there alone: pruned exactly where nothing adds it again)
    const part = { ...late, variants: [...late.variants, { when: { end: true, tip: true }, add: { 'menu/tip': { kind: 'container', parent: 'menu' } } }] };
    const partTip = toReact(part, 'bar', { naming: CLASS, library: { Bar: { ...part, folder: 'bar' } } }).split('\n').filter((l) => /\{.*&& \($/.test(l)).at(-1) || '';
    ok('a child pruned as it lands that a later add covers in part is pruned only where it stays uncovered', /^\s*\{tip && \($/.test(partTip), partTip);
    // (and one by a prop whose values are not listed, a text, brings it back where that add holds)
    const worded = { ...late, props: { ...late.props, hint: { type: 'string', default: '', figma: 'Hint' } }, variants: [...late.variants, { when: { hint: 'Help', tip: true }, add: { 'menu/tip': { kind: 'container', parent: 'menu' } } }] };
    const wordTip = toReact(worded, 'bar', { naming: CLASS, library: { Bar: { ...worded, folder: 'bar' } } }).split('\n').filter((l) => /\{.*&& \($/.test(l)).at(-1) || '';
    ok('a child pruned as it lands that a later add by a text covers in part is back where that add holds', wordTip.trim() === '{((tip && !sm) || (tip && hint === "Help")) && (', wordTip); }
  // the markup against expand, the oracle, over many small contracts drawn at random (seeded, so every run draws the
  // same ones): boxes and parts in a few levels, two or three booleans, and variants that remove and add them in any
  // order, a part removed and added by one variant too, and one added by a variant and taken away by a later one. Each part's condition is read from the markup's nesting, every
  // enclosing one held, and set against what expand draws at every combination
  { const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const R = rng(20261219), pick = (xs) => xs[Math.floor(R() * xs.length)], some = (xs, p) => xs.filter(() => R() < p);
    const shuffle = (xs) => xs.map((x) => [R(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
    const NODES = { menu: 'root', 'menu/row': 'menu', 'menu/row/tip': 'menu/row', 'menu/mark': 'menu' }, CLS = { menu: 'menu', 'menu/row': 'row', 'menu/row/tip': 'tip', 'menu/mark': 'mark' };
    const box = (id) => ({ kind: 'container', parent: NODES[id] });
    const barOf = (props, anatomy, variants) => ({ contract: 1, component: 'Bar', props: Object.fromEntries(props.map((k) => [k, { type: 'boolean', default: false, figma: k }])), anatomy: { root: { kind: 'container' }, ...anatomy }, variants });
    const random = () => {
      const props = ['sm', 'tip', 'end'].slice(0, R() < 0.5 ? 3 : 2), anatomy = {};
      for (const id of Object.keys(NODES)) if ((NODES[id] === 'root' || anatomy[NODES[id]]) && R() < (id === 'menu' ? 0.8 : 0.3)) anatomy[id] = box(id);
      const variants = Array.from({ length: 1 + Math.floor(R() * 5) }, () => {
        const ks = some(props, 0.5), when = Object.fromEntries((ks.length ? ks : [pick(props)]).map((k) => [k, R() < 0.8]));
        const remove = some(Object.keys(NODES), 0.25), add = Object.fromEntries(some(Object.keys(NODES), 0.35).map((id) => [id, box(id)]));
        return Object.fromEntries(shuffle(Object.entries({ when, ...(remove.length ? { remove } : {}), ...(Object.keys(add).length ? { add } : {}) })));
      });
      // half the time a part one variant adds is taken away by a later one, at the same props, more, fewer or other ones
      const adder = R() < 0.5 && pick(variants.map((v, i) => [v, i]).filter(([v]) => v.add));
      if (adder) {
        const [v, i] = adder, when = { ...v.when }, ks = Object.keys(when), rest = props.filter((k) => !(k in when)), how = pick(['same', 'more', 'fewer', 'other']);
        if (how === 'more' && rest.length) when[pick(rest)] = R() < 0.8;
        if (how === 'fewer' && ks.length > 1) delete when[pick(ks)];
        if (how === 'other') { const k = pick(props); when[k] = !(when[k] ?? false); }
        variants.splice(i + 1 + Math.floor(R() * (variants.length - i)), 0, { when, remove: [pick(Object.keys(v.add))] });
      }
      return barOf(props, anatomy, variants);
    };
    const wrong = (x) => {
      const src = toReact(x, 'bar', { naming: CLASS, library: { Bar: { ...x, folder: 'bar' } } }).split('\n'), conds = [], at = new Map();
      for (const l of src) { const m = /^\s*\{(.*) && \($/.exec(l), n = /className="ds-bar__([\w-]+)"/.exec(l); if (m) conds.push(m[1]); else if (/^\s*\)\}$/.test(l)) conds.pop(); else if (n) at.set(n[1], [...conds]); }
      const ps = Object.keys(x.props), out = [];
      for (let i = 0; i < 1 << ps.length; i++) {
        const when = Object.fromEntries(ps.map((k, j) => [k, !!(i & (1 << j))])), there = expand(x, when);
        const holds = (cs) => cs.every((cnd) => new Function(...ps, `return (${cnd});`)(...ps.map((k) => when[k])));
        for (const id of Object.keys(NODES)) if (!!there[id] !== (at.has(CLS[id]) && holds(at.get(CLS[id])))) out.push(`${id} at ${JSON.stringify(when)}`);
      }
      return out;
    };
    const ALL = ['sm', 'tip', 'end'], menu = { menu: box('menu') };
    const named = [
      // (a tip landing in a row a size's put-back adds with the menu, after the size took the menu away)
      barOf(ALL, menu, [{ when: { sm: true }, remove: ['menu'] }, { when: { tip: true }, add: { 'menu/row': box('menu/row') } }, { when: { sm: true, end: true }, add: { menu: box('menu'), 'menu/row': box('menu/row') } }, { when: { end: true }, add: { 'menu/row/tip': box('menu/row/tip') } }]),
      // (a tip added into the row its own variant takes away, a later variant adding the row alone)
      barOf(ALL, menu, [{ when: { tip: true }, remove: ['menu/row'], add: { 'menu/row/tip': box('menu/row/tip') } }, { when: { end: true }, add: { 'menu/row': box('menu/row') } }]),
      // (a row added, its menu taken away and both put back by later variants, a tip landing between)
      barOf(ALL, menu, [{ when: { tip: true }, add: { 'menu/row': box('menu/row') } }, { when: { sm: true }, remove: ['menu'] }, { when: { sm: true, tip: true }, add: { 'menu/row': box('menu/row') } }, { when: { end: true }, add: { 'menu/row/tip': box('menu/row/tip') } }, { when: { sm: true, end: true }, add: { menu: box('menu'), 'menu/row': box('menu/row') } }]),
      // (a tip a variant adds and the same props then take away)
      barOf(ALL, menu, [{ when: { sm: true }, add: { 'menu/mark': box('menu/mark') } }, { when: { sm: true }, remove: ['menu/mark'] }]),
    ];
    for (const [i, x] of named.entries()) ok(`a named contract's parts (${i + 1}) are drawn by the markup where expand draws them`, !wrong(x).length, wrong(x).join('; '));
    const N = 1500, bad = [];
    for (let i = 0; i < N; i++) { const x = random(), w = wrong(x); if (w.length) bad.push(`${JSON.stringify(x.anatomy)} ${JSON.stringify(x.variants)}: ${w.slice(0, 3).join('; ')}`); }
    ok(`every part of ${N} random contracts is drawn by the markup where expand draws it`, !bad.length, `${bad.length} disagree, the first: ${bad[0]}`);
    // (and with combination entries, applied after the rest and the one naming fewest props first, wherever each stands:
    // a mark a pair adds, listed before a broader combination that takes it away)
    const combined = (x, p) => ({ ...x, variants: x.variants.map((v) => (R() < p ? { ...v, combination: true } : v)) });
    const listed = combined(barOf(ALL, menu, [{ when: { sm: true, tip: true }, add: { 'menu/mark': box('menu/mark') } }, { when: { sm: true }, remove: ['menu/mark'] }]), 1);
    ok('a part a narrower combination adds is drawn where a broader one listed after it takes it away, as expand applies them', !wrong(listed).length, wrong(listed).join('; '));
    const badly = [];
    for (let i = 0; i < N; i++) { const x = combined(random(), 0.6), w = wrong(x); if (w.length) badly.push(`${JSON.stringify(x.anatomy)} ${JSON.stringify(x.variants)}: ${w.slice(0, 3).join('; ')}`); }
    ok(`every part of ${N} random contracts with combinations is drawn by the markup where expand draws it`, !badly.length, `${badly.length} disagree, the first: ${badly[0]}`); }
  // a narrower removal stacked on the put-back still takes it away
  const bar3 = { ...bar, props: { ...bar.props, busy: { type: 'boolean', default: false, figma: 'Busy' } }, variants: [...bar.variants, { when: { sm: true, end: true, busy: true }, remove: ['menu'] }] };
  ok('a removal narrower than a put-back still takes the part away', /\{\(!sm \|\| \(end && !busy\)\) && \(/.test(toReact(bar3, 'bar', { naming: CLASS, library: { Bar: { ...bar3, folder: 'bar' } } })));
  // a part only variants draw, taken away by one and put back by a narrower one, is drawn there too; a broader add that
  // the removal overrides is no put-back
  const tag = { contract: 1, component: 'Tag', props: { x: { type: 'boolean', default: false, figma: 'X' }, off: { type: 'boolean', default: false, figma: 'Off' }, sm: { type: 'boolean', default: false, figma: 'Sm' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { x: true }, add: { close: { kind: 'container', parent: 'root' } } }, { when: { x: true, off: true }, remove: ['close'] }, { when: { x: true, off: true, sm: true }, add: { close: { kind: 'container', parent: 'root' } } }] };
  { const tr = toReact(tag, 'tag', { naming: CLASS, library: { Tag: { ...tag, folder: 'tag' } } });
    ok('a part only variants draw, put back by a narrower add over a removal, is drawn there', tr.includes('{((x && !off) || (x && sm)) && ('), tr.split('\n').find((l) => /close/.test(l))); }
  // a part a variant puts back with other words says those there, the later variant over the earlier
  { const lab = { contract: 1, component: 'Lab', props: { required: { type: 'boolean', default: true, figma: 'Required' }, compact: { type: 'boolean', default: false, figma: 'Compact' } },
      anatomy: { root: { kind: 'container' }, mark: { kind: 'text', parent: 'root', content: '*' } },
      variants: [{ when: { required: false }, add: { mark: { kind: 'text', parent: 'root', content: 'Optional' } } }, { when: { required: false, compact: true }, add: { mark: { kind: 'text', parent: 'root', content: 'Opt.' } } }] };
    const r = toReact(lab, 'lab', { naming: CLASS, library: { Lab: { ...lab, folder: 'lab' } } }), php = toSnippet(lab, 'lab', { naming: CLASS, library: { Lab: { ...lab, folder: 'lab' } } });
    ok('a part a variant puts back with other words says them there, the later variant first', /\(!required && compact\) \? "Opt\." : \(!required \? "Optional" : "\*"\)/.test(r) && /: \(!\$required \? 'Optional' : '\*'\)/.test(php)); }
  { const lab2 = { contract: 1, component: 'Lab', props: { required: { type: 'boolean', default: true, figma: 'Required' }, small: { type: 'boolean', default: false, figma: 'Small' } },
      anatomy: { root: { kind: 'container' }, mark: { kind: 'text', parent: 'root', content: '*' } },
      variants: [{ when: { required: false }, add: { mark: { kind: 'text', parent: 'root', content: 'Optional' } } }, { when: { required: false, small: true }, add: { mark: { kind: 'text', parent: 'root', content: '*' } } }] };
    ok('a later variant that gives a part its own words back says them over an earlier one\'s', /\(!required && small\) \? "\*" : \(!required \? "Optional" : "\*"\)/.test(toReact(lab2, 'lab', { naming: CLASS, library: { Lab: { ...lab2, folder: 'lab' } } }))); }
  { const lab3 = { contract: 1, component: 'Lab', props: { required: { type: 'boolean', default: true, figma: 'Required' } }, anatomy: { root: { kind: 'container' }, mark: { kind: 'text', parent: 'root', content: '*' } },
      variants: [{ when: { required: false }, set: { 'mark.content': 'Optional' } }] };
    ok('words a variant sets on a base text are said there', /!required \? "Optional" : "\*"/.test(toReact(lab3, 'lab', { naming: CLASS, library: { Lab: { ...lab3, folder: 'lab' } } }))); }
  // a part only variants draw, each with its own words (a slider's message: the error text at error, the warning
  // text at warning; its status icon's label: a prop's words at one status, words of its own at another)
  { const msg = { contract: 1, component: 'Msg', props: { state: { type: 'enum', values: ['enabled', 'error', 'warning', 'done'], default: 'enabled', figma: 'State' },
      errorText: { type: 'string', default: 'Error', figma: 'Error text', sets: ['label'] }, warningText: { type: 'string', default: 'Warning', figma: 'Warning text', sets: ['label'] } },
      anatomy: { root: { kind: 'container' } },
      variants: [{ when: { state: 'error' }, add: { label: { kind: 'text', parent: 'root', content: '{errorText}' } } }, { when: { state: 'warning' }, add: { label: { kind: 'text', parent: 'root', content: '{warningText}' } } },
        { when: { state: 'done' }, add: { label: { kind: 'text', parent: 'root', content: 'Done' } } }] };
    const label = (c) => toReact(c, 'msg', { naming: CLASS, library: { Msg: { ...c, folder: 'msg' } } }).split('\n').find((l) => l.includes('ds-msg__label')) || '';
    const r = label(msg);
    ok('a part only variants draw says each one\'s words there: another prop\'s, or words of its own', /\(state === "warning"\) \? warningText/.test(r) && /errorText/.test(r) && /"Done"/.test(r), r);
    ok('which words a part only variants draw shows is the same whatever order the variants come in', r === label({ ...msg, variants: [...msg.variants].reverse() }), `${r}\n${label({ ...msg, variants: [...msg.variants].reverse() })}`);
    const lit = { ...msg, props: { state: msg.props.state }, variants: [{ when: { state: 'error' }, add: { label: { kind: 'text', parent: 'root', content: 'Error' } } }, { when: { state: 'warning' }, add: { label: { kind: 'text', parent: 'root', content: 'Warning' } } }] };
    ok('a part only variants draw, with words of its own in each, says each one\'s', /"Warning"/.test(label(lit)) && /"Error"/.test(label(lit)) && /state === "(warning|error)"/.test(label(lit)), label(lit)); }
  // a variant's words that equal a prop's default stay the literal the design unbinds the text to there: the caller's
  // words never reach it (ruled 2026-11-28, reversing the collapse into the prop)
  { const f = { contract: 1, component: 'Fld', props: { filled: { type: 'boolean', default: false, figma: 'Filled' }, placeholderText: { type: 'string', default: 'Search', figma: 'Placeholder', sets: ['t'] }, valueText: { type: 'string', default: 'Search', figma: 'Value', sets: ['t'] } },
      anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: '{placeholderText}' } }, variants: [{ when: { filled: true }, set: { 't.content': 'Search' } }] };
    const r = toReact(f, 'fld', { naming: CLASS, library: { Fld: { ...f, folder: 'fld' } } }).split('\n').find((l) => l.includes('ds-fld__t')) || '';
    ok('a variant\'s words equal to another prop\'s default stay a literal there, never that prop', r.includes('{filled ? "Search" : placeholderText}'), r);
    const one = { ...f, props: { filled: f.props.filled, placeholderText: f.props.placeholderText } };
    const r1 = toReact(one, 'fld', { naming: CLASS, library: { Fld: { ...one, folder: 'fld' } } }).split('\n').find((l) => l.includes('ds-fld__t')) || '';
    ok('a variant\'s words equal to its own prop\'s default stay a literal there, beside the prop elsewhere', r1.includes('{filled ? "Search" : placeholderText}'), r1);
    // a part only variants draw, added with words of its own that another variant binds back to the prop (a read-only
    // label that says "Label" until filled): its own words where it is added, the prop's where it is bound
    const ro = { contract: 1, component: 'Ro', props: { ro: { type: 'boolean', default: false, figma: 'Read only' }, filled: { type: 'boolean', default: false, figma: 'Filled' }, labelText: { type: 'string', default: 'Label', figma: 'Label', sets: ['t'] } },
      anatomy: { root: { kind: 'container' } }, variants: [{ when: { ro: true }, add: { t: { kind: 'text', parent: 'root', content: 'Label' } } }, { when: { ro: true, filled: true }, set: { 't.content': '{labelText}' } }] };
    const rr = toReact(ro, 'ro', { naming: CLASS, library: { Ro: { ...ro, folder: 'ro' } } }).split('\n').find((l) => l.includes('ds-ro__t')) || '';
    ok('a part only variants draw keeps its own words where it is added, and the prop where a variant binds it back', /\? labelText : "Label"/.test(rr), rr);
    // overlapping variants of as many props come in one order whatever order their props are written in
    const ov = { contract: 1, component: 'Ov', props: { a: { type: 'boolean', default: false, figma: 'A' }, b: { type: 'boolean', default: false, figma: 'B' }, z: { type: 'boolean', default: false, figma: 'Z' } }, anatomy: { root: { kind: 'container' } },
      variants: [{ when: { z: true, a: true }, add: { m: { kind: 'text', parent: 'root', content: 'ZA' } } }, { when: { b: true, z: true }, add: { m: { kind: 'text', parent: 'root', content: 'BZ' } } }] };
    const ovl = (c) => toReact(c, 'ov', { naming: CLASS, library: { Ov: { ...c, folder: 'ov' } } }).split('\n').find((l) => l.includes('ds-ov__m')) || '';
    const ov2 = { ...ov, variants: [{ ...ov.variants[0], when: { a: true, z: true } }, { ...ov.variants[1], when: { z: true, b: true } }] };
    // (a condition's terms stay in the order written; which words are the fallback and which the choice is the order)
    const terms = (l) => l.replace(/\(([a-z]+) && ([a-z]+)\)/g, (_, x, y) => `(${[x, y].sort().join(' && ')})`);
    ok('overlapping variants of as many props are ordered by their props, not the order they are written in', terms(ovl(ov)) === terms(ovl(ov2)), `${ovl(ov)}\n${ovl(ov2)}`); }
  // a snippet's nested choice is bracketed (PHP 8 refuses it bare), and no value is the language's null
  const php = toSnippet(lib.Row, 'row', { naming: KIRBY, library: lib });
  const phpFile = path.join(os.tmpdir(), `row-${process.pid}.php`); fs.writeFileSync(phpFile, php);
  let lint = ''; try { lint = execFileSync('php', ['-l', phpFile], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { lint = `${e.stdout || ''}${e.stderr || ''}` || 'no php'; }
  ok('a snippet that passes a placed component a value its variants choose is PHP that parses', /No syntax errors/.test(lint) || /no php/.test(lint) && !/undefined/.test(php));
}

// a shape a variant turns into a frame of shapes (a radio's circle that holds a dot once checked): those drawn inside it
{ const radio = { component: 'Dot', props: { checked: { type: 'boolean', default: false, figma: 'Checked' } }, anatomy: { root: { kind: 'container' }, circle: { kind: 'graphic', parent: 'root', shape: 'rectangle' } },
    variants: [{ when: { checked: true }, set: { 'circle.kind': 'container', 'circle.shape': null }, add: { 'circle/dot': { kind: 'graphic', parent: 'circle', shape: 'ellipse' } } }] };
  ok('a shape a variant fills with shapes draws them inside it', /h\("span", \{ "data-part": "circle", "aria-hidden": "true" \},\s*\(checked\) && h\("span", \{ "data-part": "dot"/.test(toElement(radio, 'dot', { naming: ELEMENT, library: {} }))); }

// an instance a variant detaches (a field's menu turned a frame of its own at read-only, its layers listed under it):
// that frame and those layers drawn as the component's own there, the placed component everywhere else
{ const base = { component: 'Base', props: {}, anatomy: { root: { kind: 'container' }, items: { kind: 'container', parent: 'root', order: 0 } }, variants: [] };
  const field = { component: 'Field', props: { state: { type: 'enum', values: ['enabled', 'read-only'], default: 'enabled', figma: 'State' } },
    anatomy: { root: { kind: 'container' }, base: { kind: 'instance', parent: 'root', component: 'Base', order: 0 }, 'base/items': { kind: 'container', parent: 'base', order: 0, layout: { direction: 'row', gap: 16 } } },
    variants: [{ when: { state: 'read-only' }, set: { 'base.kind': 'container', 'base.component': null, 'base.layout': { direction: 'column', gap: 0 } }, add: { 'base/items/words': { kind: 'text', parent: 'base/items', content: 'Read', order: 0 } } }] };
  const lib = { Base: { ...base, folder: 'base' }, Field: { ...field, folder: 'field' } }, el = toElement(field, 'field', { naming: ELEMENT, library: lib });
  // a narrower combination that adds the instance again places the component there, as the add replaces the part whole
  const dense = { ...field, props: { ...field.props, dense: { type: 'boolean', default: false, figma: 'Dense' } }, variants: [...field.variants, { when: { state: 'read-only', dense: true }, combination: true, add: { base: { kind: 'instance', parent: 'root', component: 'Base', order: 0 } } }] };
  const ed = toElement(dense, 'field', { naming: ELEMENT, library: { ...lib, Field: { ...dense, folder: 'field' } } });
  ok('a narrower combination that adds a detached instance again places the component there',
    /placed\(parts\["base"\], renderBase/.test(ed) && /!\(!dense && state === "read-only"\)\) && placed/.test(ed.split('\n').filter((l) => /parts\["base"\]|data-part": "base"/.test(l)).join('\n')), ed.split('\n').filter((l) => /parts\["base"\]|data-part": "base"/.test(l)).join('\n'));
  ok('an instance a variant detaches is that frame, with its listed layers, where the variant holds, and the placed component elsewhere',
    /\(!\(state === "read-only"\)\) && placed\(parts\["base"\], renderBase/.test(el) && /\(state === "read-only"\) && h\("div", \{ "data-part": "base" \},\s*h\("div", \{ "data-part": "items" \},\s*h\("span", \{ "data-part": "words" \},\s*"Read"\)/.test(el), el);
  // (and read back by that hook: the mapping names the detached layer as the sheet and the markup do, never skipped)
  const layers = toParity(field, 'field', { naming: ELEMENT, library: lib, framework: 'web-components' }).layers;
  ok('a layer listed under a detached instance is mapped by the hook it is drawn with there', layers['Base > Items > Words'] === 'ds-field:is([state="read-only"]) > [data-part="base"] > [data-part="items"] > [data-part="words"]', JSON.stringify(layers));
  // an instance placed in the detached one, detached in turn (its id not under its box's): drawn, styled and read by one
  // hook, never an empty one
  const nest = { ...field, anatomy: { ...field.anatomy, inner: { kind: 'instance', parent: 'base/items', component: 'Base', order: 1 }, 'inner/items': { kind: 'container', parent: 'inner', order: 0 } },
    variants: [{ when: { state: 'read-only' }, set: { 'base.kind': 'container', 'base.component': null, 'inner.kind': 'container', 'inner.component': null, 'inner/items.layout': { direction: 'row', gap: 8 } } }] };
  const nl = { ...lib, Field: { ...nest, folder: 'field' } }, nel = toElement(nest, 'field', { naming: ELEMENT, library: nl }), ncss = toCss(nest, 'field', { naming: ELEMENT, library: nl }), nmap = toParity(nest, 'field', { naming: ELEMENT, library: nl, framework: 'web-components' }).layers;
  ok('an instance nested in a detached one and detached too is drawn, styled and mapped by the same hook',
    /h\("div", \{ "data-part": "inner" \},\s*h\("div", \{ "data-part": "items" \}/.test(nel) && !ncss.includes('[data-part=""]') && /\[data-part="inner"\] > \[data-part="items"\] \{/.test(ncss) && nmap['Base > Items > Inner'] === 'ds-field:is([state="read-only"]) > [data-part="base"] > [data-part="items"] > [data-part="inner"]', `${nel}\n${ncss}\n${JSON.stringify(nmap)}`);
  // a layer under the detached instance that is also drawn where the instance is placed (a variant adds it there too) is
  // the placed component's there: mapped only where the instance is detached, never by one selector blind to the
  // combination, which would name whatever the placed component draws at that hook; and a narrower
  // variant that places the instance again draws the placed component there
  const back = { ...field, props: { ...field.props, small: { type: 'boolean', default: false, figma: 'Small' } },
    variants: [field.variants[0], { when: { small: true }, add: { 'base/items/extra': { kind: 'text', parent: 'base/items', content: 'X', order: 1 } } },
      { when: { state: 'read-only', small: true }, combination: true, set: { 'base.kind': 'instance', 'base.component': 'Base' } }] };
  const bl = { ...lib, Field: { ...back, folder: 'field' } }, bel = toElement(back, 'field', { naming: ELEMENT, library: bl }), bmap = toParity(back, 'field', { naming: ELEMENT, library: bl, framework: 'web-components' }).layers;
  // (and where the instance is placed, the layer the variant adds inside it is read at the instance's own hook too: the
  // frame's selector alone matched nothing there, so a layer the design draws read as absent)
  ok('a layer a detached instance also draws placed is mapped under the frame\'s condition, and at the placed instance', bmap['Base > Items > Extra'] === 'ds-field:is([state="read-only"]):not([state="read-only"][small]:not([small="false"])) > [data-part="base"] > [data-part="items"] > [data-part="extra"], ds-field > [data-part="base"] > [data-part="items"] > [data-part="extra"]', JSON.stringify(bmap));
  ok('a narrower variant that sets a detached instance back places the component there', /\(!\(!small && state === "read-only"\)\) && placed\(parts\["base"\]/.test(bel) && /\(!small && state === "read-only"\) && h\("div", \{ "data-part": "base" \}/.test(bel), bel); }

// a part a variant adds inside a box another takes away and a narrower one puts back alone (a field's focus border, added
// open, its trigger gone at inline and back at inline and open): gone there with its box, as expand takes it
{ const f = { component: 'Dd', props: { open: { type: 'boolean', default: false, figma: 'Open' }, inline: { type: 'boolean', default: false, figma: 'Inline' } },
    anatomy: { root: { kind: 'container' }, trigger: { kind: 'container', parent: 'root', order: 0 } },
    variants: [{ when: { open: true }, add: { 'trigger/border': { kind: 'graphic', parent: 'trigger', order: 0 } } }, { when: { inline: true }, remove: ['trigger'] },
      { when: { inline: true, open: true }, add: { trigger: { kind: 'container', parent: 'root', order: 0 } } }] };
  const el = toElement(f, 'dd', { naming: ELEMENT, library: {} });
  const all = [{}, { open: true }, { inline: true }, { open: true, inline: true }].every((w) => { const a = expand(f, { ...variantDefaults(f), ...w }); return !!a['trigger/border'] === (w.open === true && !w.inline); });
  ok('a part a removed box takes with it stays gone where a narrower variant puts back the box alone', all && /\(open && !inline\) && h\("span", \{ "data-part": "border"/.test(el), el); }

// a variable mode a holder sets on a placed instance overrides that component's own (Figma's instance override): the
// component writes its own mode before the host's attributes, and the holder sets none (null) where it overrides nothing
{ const btn = { component: 'Btn', props: {}, anatomy: { root: { kind: 'container', modes: { tone: 'subtle' } } }, variants: [] };
  const holder = { component: 'Holder', props: { on: { type: 'boolean', default: false, figma: 'On' } }, anatomy: { root: { kind: 'container' }, btn: { kind: 'instance', parent: 'root', component: 'Btn' } },
    variants: [{ when: { on: true }, set: { 'btn.modes': { tone: 'selected' } } }] };
  const own = toElement(btn, 'btn', { naming: ELEMENT, library: {} }), held = toElement(holder, 'holder', { naming: ELEMENT, library: { Btn: { ...btn, folder: 'btn' } } });
  ok('a mode a holder sets on a placed instance overrides its own: own mode before the host, none set where none overrides, its null leaving the own one standing', /h\("ds-btn", \{ "data-tone": "subtle", \.\.\.rest, \.\.\.Object\.fromEntries\(Object\.entries\(host\)\.filter\(\(\[, v\]\) => v != null\)\)/.test(own) && /"data-tone": on \? "selected" : null/.test(held), own + held); }

{ // a boolean axis Figma spells otherwise (isDisabled=false, not False): the mapping keys its options so, or no variant
  // name matches, the governed reading renders none and no pointer state is forced (the self leg never read a focus)
  const c = { component: 'Chip', props: { state: { type: 'enum', values: ['default', 'focus'], default: 'default', figmaValues: ['default', 'focus'], role: 'interaction', pointer: ['focus'], figma: 'state' },
    isDisabled: { type: 'boolean', default: false, axis: true, figmaValues: ['false', 'true'], figma: 'isDisabled' }, isOn: { type: 'boolean', default: true, axis: true, figmaValues: ['true', 'false'], figma: 'isOn' } },
    anatomy: { root: { kind: 'container' } }, variants: [] };
  const m = toParity(c, 'chip', { naming: ELEMENT, library: {}, framework: 'web-components' });
  const { expand: render } = await import('../parity/project.mjs');
  const got = render(m, [{ name: 'state=focus, isDisabled=true, isOn=false' }, { name: 'state=default, isDisabled=false, isOn=true' }], {});
  const f = got.get('state=focus, isDisabled=true, isOn=false');
  ok('a boolean axis is keyed as the design spells its options, so its variants render and a pointer state is forced', got.size === 2 && !!f && f.pseudo === 'focus-visible' && f.args.isDisabled === true && f.args.isOn === false
    && JSON.stringify(m.axes.isDisabled) === '{"false":{},"true":{"isDisabled":true}}', JSON.stringify(m.axes)); }

{ // an instance only focus draws (held by the markup, shown by the sheet there), given another prop at focus and checked:
  // passed by that prop, as the instance is drawn at focus alone (a radio's icon checked at focus drew unchecked)
  const icon = { component: 'Dot', props: { on: { type: 'boolean', default: false, axis: true, figma: 'on' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const state = { type: 'enum', values: ['default', 'focus'], default: 'default', role: 'interaction', pointer: ['focus'], figma: 'state' };
  const r = { component: 'Pick', props: { state, on: { type: 'boolean', default: false, axis: true, figma: 'on' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { state: 'focus' }, add: { dot: { kind: 'instance', parent: 'root', component: 'Dot', with: { on: 'false' } } } }, { when: { state: 'focus', on: true }, set: { 'dot.with': { on: 'true' } } }] };
  const out = toElement(r, 'pick', { naming: ELEMENT, library: { Dot: { ...icon, folder: 'dot' } } });
  ok('an instance only a pointer state draws takes the props a variant at that state and another prop gives it', /renderDot, \{ on: on \}/.test(out), out); }

{ // a text entry's has-value flag spelt hasValue=true: keyed so too, and a boolean whose options spell no true and false
  // is refused by name, never left to match no variant
  const field = { component: 'Field', props: { placeholder: { type: 'string', default: 'Search', sets: ['box/ph'] }, value: { type: 'string', default: 'Text', sets: ['box/val'] },
    hasValue: { type: 'boolean', default: false, axis: true, figmaValues: ['false', 'true'], figma: 'hasValue' } },
    anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' }, 'box/ph': { kind: 'text', parent: 'box', content: '{placeholder}' } },
    variants: [{ when: { hasValue: true }, add: { 'box/val': { kind: 'text', parent: 'box', content: '{value}' } }, remove: ['box/ph'] }] };
  PROJECTS.recordSettings(field, { ...HOUSE, textEntry: { placeholder: 'placeholder', value: 'value' } });
  const m = toParity(field, 'field', { naming: ELEMENT, library: {}, framework: 'web-components' });
  const odd = { component: 'Odd', props: { on: { type: 'boolean', default: false, axis: true, figmaValues: ['Off', 'On'], figma: 'on' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  let refused = '';
  try { toParity(odd, 'odd', { naming: ELEMENT, library: {}, framework: 'web-components' }); } catch (e) { refused = e.message; }
  ok('a has-value flag is keyed as the design spells it; options that spell no true and false are refused by name', JSON.stringify(Object.keys(m.axes.hasValue).sort()) === '["false","true"]' && m.axes.hasValue.true.value === 'Text'
    && /on's options \["Off","On"\] spell no true and false/.test(refused), JSON.stringify(m.axes) + refused); }

{ // an instance held at two pointer states, a variant at one of them giving it a prop: a copy per state, each with its
  // own state's props (to-code's pointerWithOf), never one element showing at both
  const icon = { component: 'Dot', props: { on: { type: 'boolean', default: false, axis: true, figma: 'on' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const state = { type: 'enum', values: ['default', 'hover', 'focus'], default: 'default', role: 'interaction', pointer: ['hover', 'focus'], figma: 'state' };
  const dot = { kind: 'instance', parent: 'root', component: 'Dot', with: { on: 'false' } };
  const r = { component: 'Pick', props: { state, on: { type: 'boolean', default: false, axis: true, figma: 'on' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { state: 'hover' }, add: { dot } }, { when: { state: 'focus' }, add: { dot } }, { when: { state: 'focus', on: true }, set: { 'dot.with': { on: 'true' } } }] };
  const out = toElement(r, 'pick', { naming: ELEMENT, library: { Dot: { ...icon, folder: 'dot' } } });
  ok('an instance two pointer states draw is a copy for each, a prop one of them gives passed on its copy alone; no gap',
    /renderDot, \{ on: false \}, \{[^}]*"data-pointer": "rest"/.test(out) && /renderDot, \{ on: false \}, \{[^}]*"data-pointer": "hover"/.test(out) && /renderDot, \{ on: on \}, \{[^}]*"data-pointer": "focus"/.test(out) && !/given props only a pointer state/.test(out), out); }

{ // a placeholder swap a holder fills with a component of the library's (a picker's options slot holding a grid): the
  // placed one takes it as content, drawn where its placeholder was, the placeholder only where none is passed; the holder
  // passes its own instance there, and the mapping reads it, and what is inside it, under the holder's hook for it
  const slot = { component: 'Slot', figma: { key: 'k-slot' }, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const grid = { component: 'Grid', figma: { key: 'k-grid' }, props: {}, anatomy: { root: { kind: 'container' }, cell: { kind: 'text', parent: 'root', content: '1' } }, variants: [] };
  const pick = { component: 'Pick', figma: { key: 'k-pick' }, props: { slotOptions: { type: 'instance', figma: 'slot {Options}', swaps: ['menu/slot'] } },
    anatomy: { root: { kind: 'container' }, menu: { kind: 'container', parent: 'root' }, 'menu/slot': { kind: 'instance', parent: 'menu', component: 'Slot', swappedBy: 'slotOptions' } }, variants: [] };
  const date = { component: 'Date', figma: { key: 'k-date' }, props: {}, anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick', with: { 'slot {Options}': 'Grid' }, withKeys: { 'slot {Options}': 'k-grid' } },
    'pick/menu': { kind: 'container', parent: 'pick' }, 'pick/menu/grid': { kind: 'instance', parent: 'pick/menu', component: 'Grid', key: 'k-grid' }, 'pick/menu/grid/cell': { kind: 'text', parent: 'pick/menu/grid', content: '1' } }, variants: [] };
  const L = { Slot: { ...slot, folder: 'slot' }, Grid: { ...grid, folder: 'grid' }, Pick: { ...pick, folder: 'pick' }, Date: { ...date, folder: 'date' } };
  const po = toElement(pick, 'pick', { naming: ELEMENT, library: L }), dout = toElement(date, 'date', { naming: ELEMENT, library: L });
  const m = toParity(date, 'date', { naming: ELEMENT, library: L, framework: 'web-components' }).byId;
  ok('a placeholder swap a holder fills with a library component is content: passed, drawn in its place, read under the holder\'s hook',
    /typeof slotOptions !== "string"\) && slotOptions/.test(po) && /typeof slotOptions === "string"\) && h\("span", \{ "data-part": "slot"/.test(po)
    && /slotOptions: \[placed\(parts\["grid"\], renderGrid/.test(dout)
    && m['pick/menu/grid'] === 'ds-date > [data-part="pick"] > [data-part="menu"] > [data-part="grid"]'
    && m['pick/menu/grid/cell'] === 'ds-date > [data-part="pick"] > [data-part="menu"] > [data-part="grid"] > [data-part="cell"]', po + dout + JSON.stringify(m));
  // (a second holder whose walk records no key for the value: no component drawn there by its name, said and counted)
  const old = { ...date, component: 'Old', anatomy: { ...date.anatomy, pick: { ...date.anatomy.pick, withKeys: undefined } } }, L2 = { ...L, Old: { ...old, folder: 'old' } };
  const oout = toElement(old, 'old', { naming: ELEMENT, library: L2 }), osaid = unsaidIn(old, { library: L2 });
  ok('a swap taking content, given a value with no key, draws no component of that name there: said unkeyed (retake at 0.135.0)',
    !/slotOptions: \[placed\(parts\["grid"\], renderGrid/.test(oout) && osaid.some((u) => u.kind === 'unkeyed' && u.at === 'pick' && /retake/.test(u.why)), oout + JSON.stringify(osaid));
  // (report 828e6fd0: a key two components of the library hold names neither, in whatever order they are listed)
  const twin = { ...grid, component: 'Twin', folder: 'twin' }, tab = { ...grid, component: 'Tab', folder: 'tab', figma: { key: 'k-tab' } }, G = { ...grid, folder: 'grid' };
  const tabbed = JSON.parse(JSON.stringify({ ...date, component: 'Tabbed', folder: 'tabbed' }).replaceAll('k-grid', 'k-tab').replaceAll('"Grid"', '"Tab"'));
  const both = [[['Grid', G], ['Twin', twin]], [['Twin', twin], ['Grid', G]]].map((pair) => { const { Grid: _, ...rest } = L; return Object.fromEntries([...pair, ...Object.entries({ ...rest, Tab: tab, Tabbed: tabbed })]); });
  ok('heldByKey: a key two components hold is neither\'s, in either order; one a single component holds is its', both.every((l) => heldByKey(l, 'k-grid') === null && heldByKey(l, 'k-tab') === tab));
  const outs = both.map((l) => [toElement(date, 'date', { naming: ELEMENT, library: l }), unsaidIn(date, { library: l })]);
  ok('a swap given a key two components hold puts neither in, said with both names, the same in either order',
    JSON.stringify(outs[0][1]) === JSON.stringify(outs[1][1]) && outs.every(([o]) => !/slotOptions: \[/.test(o)) && outs[0][1].some((u) => u.at === 'pick' && /held by grid and twin/.test(u.why)), JSON.stringify(outs));
  const swapped = both.map((l) => [swappedIn(l, pick, pick.props.slotOptions), swappedIn(l, pick, pick.props.slotOptions).unkeyed]);
  ok('swappedIn: …and lists it, naming both, with only the component a key alone holds swapped in', swapped.every(([s, u]) => s.join() === 'Tab' && u.some((x) => /^Date: Grid \(.*held by grid and twin/.test(x))), JSON.stringify(swapped)); }

{ // a swap that takes content (one holder fills an icon wrapper's glyph with a component of the library's), filled by
  // another holder with a drawing alone the library holds (a search glyph): passed by its name, as givenOf passes a
  // drawing, so the wrapper draws its mark where the mapping reads the wrapper's own part; never the drawing as an
  // element under the holder's hook, which the mapping does not read (2026-12-17: a search field's glyph read as no instance)
  const glyph = (n, k) => ({ component: n, figma: { key: k }, props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root' }, 'icon/glyph': { kind: 'graphic', parent: 'icon' } }, variants: [] });
  const mark = { component: 'Mark', figma: { key: 'k-mark' }, props: { icon: { type: 'instance', figma: '<icon>', swaps: ['iconIcon'] } },
    anatomy: { root: { kind: 'container' }, iconIcon: { kind: 'instance', parent: 'root', component: 'Image', key: 'k-img', swappedBy: 'icon' } }, variants: [] };
  const holder = (name, comp, key) => ({ component: name, figma: { key: `k-${name}` }, props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Mark', key: 'k-mark', with: { '<icon>': comp }, withKeys: { '<icon>': key } },
    'icon/x': { kind: 'instance', parent: 'icon', component: comp, key }, 'icon/x/icon': { kind: 'container', parent: 'icon/x' }, 'icon/x/icon/glyph': { kind: 'graphic', parent: 'icon/x/icon' } }, variants: [] });
  const badge = { component: 'Badge', figma: { key: 'k-badge' }, props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'B' } }, variants: [] };
  const L = { Image: { ...glyph('Image', 'k-img'), folder: 'image' }, Search: { ...glyph('Search', 'k-search'), folder: 'search' }, Badge: { ...badge, folder: 'badge' }, Mark: { ...mark, folder: 'mark' },
    Hold: { ...holder('Hold', 'Search', 'k-search'), folder: 'hold' }, Other: { ...holder('Other', 'Badge', 'k-badge'), folder: 'other' } };
  const hout = toElement(L.Hold, 'hold', { naming: ELEMENT, library: L }), oout = toElement(L.Other, 'other', { naming: ELEMENT, library: L });
  const hm = toParity(L.Hold, 'hold', { naming: ELEMENT, library: L, framework: 'web-components' }).byId;
  ok('a swap taking content, given a drawing alone the library holds, is passed it by name, read where the wrapper draws its mark',
    /renderMark, \{ icon: "Search" \}/.test(hout) && !/renderSearch/.test(hout) && hm['icon/x'] === 'ds-hold > [data-part="icon"] > [data-part="icon-icon"]', hout + JSON.stringify(hm));
  ok('…and given a component of the library\'s, it is drawn there, as before', /icon: \[placed\(parts\["x"\], renderBadge/.test(oout), oout);
  // (a drawing at its base and a component at a variant: one value cannot be both, so the name is kept and the mix said;
  // splicing the name out for the variant's markup lost the drawing at the base)
  const mixed = { ...holder('Mixed', 'Search', 'k-search'), props: { alt: { type: 'boolean', default: false, axis: true, figma: 'alt' } },
    variants: [{ when: { alt: true }, set: { 'icon.with': { '<icon>': 'Badge' }, 'icon.withKeys': { '<icon>': 'k-badge' } }, add: { 'icon/y': { kind: 'instance', parent: 'icon', component: 'Badge', key: 'k-badge' } } }] };
  const L3 = { ...L, Mixed: { ...mixed, folder: 'mixed' } };
  const mout = toElement(L3.Mixed, 'mixed', { naming: ELEMENT, library: L3 }), msaid = unsaidIn(L3.Mixed, { library: L3 });
  ok('…given a drawing at one combination and a component at another, the drawing\'s name is kept where it is given, the mix said',
    /renderMark, \{ icon: alt \? "Badge" : "Search" \}/.test(mout) && msaid.some((u) => u.kind === 'ambiguous' && u.at === 'icon'), mout + JSON.stringify(msaid));
  // (a drawing the swap's key resolves to under another name than the value (another library's "Search (remote …)" given
  // as "Search"): the mark draws by the value's name, which names no drawing, so the keyed one's render is placed there,
  // as one placedAs leaves unresolved is. 2026-12-20: a navigation search's icon collapsed to its padding)
  const { Search: _s, ...L0 } = L, L4 = { ...L0, 'Search (remote k)': { ...glyph('Search (remote k)', 'k-search'), folder: 'search-remote-k' } };
  const rout = toElement(L4.Hold, 'hold', { naming: ELEMENT, library: L4 });
  ok('…and given one its key resolves to under another name, that drawing\'s render is placed in the mark', /render: renderSearchRemoteK\b/.test(rout), rout);
  // (…and under the value with a folder before it ("Search" for the library's "Icons/Search", a Figma name without its
  // page): the mark's data-icon is the value, which names no drawing either, so the keyed one's render is placed too.
  // 2026-12-20: a list item's swapped divider drawn as an empty mark, the item 1px short of the design's)
  const L5 = { ...L0, 'Icons/Search': { ...glyph('Icons/Search', 'k-search'), folder: 'icons-search' } };
  const fout = toElement(L5.Hold, 'hold', { naming: ELEMENT, library: L5 });
  ok('…and given one whose name is the value under a folder, that drawing\'s render is placed in the mark', /render: renderIconsSearch\b/.test(fout), fout); }

{ // a mark the placed component draws (a picker's chevron, a wrapper the library does not hold naming its glyph by a
  // prop) that the holder draws with another glyph there (a clear icon where a value is held): passed as that glyph
  const pick = { component: 'Pick', figma: { key: 'k-pick' }, props: {}, anatomy: { root: { kind: 'container' }, field: { kind: 'container', parent: 'root' },
    'field/chev': { kind: 'instance', parent: 'field', component: 'Mark', with: { '<icon>': 'Down' } }, 'field/chev/g': { kind: 'instance', parent: 'field/chev', component: 'Down' } }, variants: [] };
  const date = { component: 'Date', figma: { key: 'k-date' }, props: {}, anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick' }, 'pick/field': { kind: 'container', parent: 'pick' },
    'pick/field/clear': { kind: 'instance', parent: 'pick/field', component: 'Mark', with: { '<icon>': 'Cross' } }, 'pick/field/clear/g': { kind: 'instance', parent: 'pick/field/clear', component: 'Cross' } }, variants: [] };
  const L = { Pick: { ...pick, folder: 'pick' }, Date: { ...date, folder: 'date' } };
  const out = toElement(date, 'date', { naming: ELEMENT, library: L });
  // (the placed component draws it open, its glyph a layer of its own: the holder draws it open in its place, its props
  // and glyph the design's, as the reading reads it by its data-with; 2026-11-28, a picker's chevron read back where the
  // holder had passed only a data-icon the open wrapper never shows)
  // (rendered, and read back as the reading reads it: the walk's foreign, foreignKey and foreignWith off its attributes,
  // made the instance by foreignAsInstance)
  const ddir = fs.mkdtempSync(path.join(os.tmpdir(), 'open-mark-'));
  fs.writeFileSync(path.join(ddir, 'dom.js'), DOM);
  for (const c of Object.values(L)) { fs.mkdirSync(path.join(ddir, c.folder)); fs.writeFileSync(path.join(ddir, c.folder, `${c.folder}.js`), toElement(c, c.folder, { naming: ELEMENT, library: L })); }
  globalThis.document = { createElement: tinyElement };
  const drawn = (await import(path.join(ddir, 'date', 'date.js'))).renderDate();
  delete globalThis.document; fs.rmSync(ddir, { recursive: true, force: true });
  const findIn = (n, f) => { if (typeof n === 'string') return null; if (f(n)) return n; for (const k of n.kids || []) { const x = findIn(k, f); if (x) return x; } return null; };
  const chev = findIn(drawn, (n) => n.attrs['data-part'] === 'chev'), g = chev && findIn(chev, (n) => n.attrs['data-part'] === 'g');
  const { foreignAsInstance } = await import('./from-code.mjs');
  const read = { anatomy: { chev: chev ? { foreign: chev.attrs['data-component'], ...(chev.attrs['data-key'] && { foreignKey: chev.attrs['data-key'] }), foreignWith: JSON.parse(chev.attrs['data-with'] || 'null') } : {} }, variants: [] };
  foreignAsInstance(read);
  ok('a wrapper the placed component draws open that the holder draws with another glyph is drawn open in its place, its props and glyph the holder\'s',
    JSON.stringify(read.anatomy.chev) === '{"kind":"instance","component":"Mark","with":{"<icon>":"Cross"}}' && !!g && g.attrs['data-icon'] === 'Cross' && !('data-icon' in chev.attrs), JSON.stringify([read.anatomy.chev, chev && chev.attrs, g && g.attrs]));
  // (and read by the hooks it is drawn with, never the placed component's part there: its glyph under its own name)
  const pm = toParity(date, 'date', { naming: ELEMENT, library: L, framework: 'web-components' });
  ok('…its layers read by the hooks it is drawn with', pm.layers['Pick > Field > Clear > G'] === 'ds-date > [data-part="pick"] > [data-part="field"] > [data-part="chev"] > [data-part="g"]', JSON.stringify(pm.layers));
}

{ // two layers of the holder in one part of the placed component, each at its own combination (a picker's chevron by
  // default, its clear icon where a value is held): each read where the placed component draws that part
  const pick = { component: 'Pick', figma: { key: 'k-pick' }, props: {}, anatomy: { root: { kind: 'container' }, field: { kind: 'container', parent: 'root' },
    'field/chev': { kind: 'instance', parent: 'field', component: 'Mark', with: { '<icon>': 'Down' } }, 'field/chev/g': { kind: 'instance', parent: 'field/chev', component: 'Down' } }, variants: [] };
  const date = { component: 'Date', props: { held: { type: 'boolean', default: false, axis: true, figma: 'held' } }, anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick' }, 'pick/field': { kind: 'container', parent: 'pick' },
    'pick/field/down': { kind: 'instance', parent: 'pick/field', component: 'Mark', with: { '<icon>': 'Down' } }, 'pick/field/down/g': { kind: 'instance', parent: 'pick/field/down', component: 'Down' } },
    variants: [{ when: { held: true }, remove: ['pick/field/down', 'pick/field/down/g'], add: { 'pick/field/clear': { kind: 'instance', parent: 'pick/field', component: 'Mark', with: { '<icon>': 'Cross' } }, 'pick/field/clear/g': { kind: 'instance', parent: 'pick/field/clear', component: 'Cross' } } }] };
  const L = { Pick: { ...pick, folder: 'pick' }, Date: { ...date, folder: 'date' } };
  const m = toParity(date, 'date', { naming: ELEMENT, library: L, framework: 'web-components' }).byId, chev = 'ds-date > [data-part="pick"] > [data-part="field"] > [data-part="chev"]';
  ok('two layers of the holder in one part of the placed component, at their own combinations, are each read there', m['pick/field/down'] === chev && m['pick/field/clear'] === chev, JSON.stringify(m)); }

{ // a placeholder swap one holder fills with a library component and another with a drawing by name (a star): each
  // holder decides its own; the drawing is passed by name and drawn as a mark, never the placeholder in its place
  const slot = { component: 'Slot', figma: { key: 'k-slot' }, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const grid = { component: 'Grid', figma: { key: 'k-grid' }, props: {}, anatomy: { root: { kind: 'container' }, cell: { kind: 'text', parent: 'root', content: '1' } }, variants: [] };
  const pick = { component: 'Pick', figma: { key: 'k-pick' }, props: { slotOptions: { type: 'instance', figma: 'slot {Options}', swaps: ['menu/slot'] } },
    anatomy: { root: { kind: 'container' }, menu: { kind: 'container', parent: 'root' }, 'menu/slot': { kind: 'instance', parent: 'menu', component: 'Slot', swappedBy: 'slotOptions' } }, variants: [] };
  const date = { component: 'Date', figma: { key: 'k-date' }, props: {}, anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick', with: { 'slot {Options}': 'Grid' }, withKeys: { 'slot {Options}': 'k-grid' } },
    'pick/menu': { kind: 'container', parent: 'pick' }, 'pick/menu/grid': { kind: 'instance', parent: 'pick/menu', component: 'Grid', key: 'k-grid' } }, variants: [] };
  const rate = { component: 'Rate', figma: { key: 'k-rate' }, props: {}, anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick', with: { 'slot {Options}': 'Star' }, withKeys: { 'slot {Options}': 'k-star' } },
    'pick/menu': { kind: 'container', parent: 'pick' }, 'pick/menu/star': { kind: 'instance', parent: 'pick/menu', component: 'Star', key: 'k-star' } }, variants: [] };
  const L = { Slot: { ...slot, folder: 'slot' }, Grid: { ...grid, folder: 'grid' }, Pick: { ...pick, folder: 'pick' }, Date: { ...date, folder: 'date' }, Rate: { ...rate, folder: 'rate' } };
  const po = toElement(pick, 'pick', { naming: ELEMENT, library: L }), ro = toElement(rate, 'rate', { naming: ELEMENT, library: L });
  // (the holder's own instance passes that component as the swap's content (placedItem): never drawn again in the swapped
  // part's place too, which would draw it twice, or replace the content, its hooks lost; 2026-12-20 review)
  { const keyedSlot = { ...L, Pick: { ...L.Pick, anatomy: { ...L.Pick.anatomy, 'menu/slot': { ...L.Pick.anatomy['menu/slot'], key: 'k-slot' } } } };
    const dout = toElement(date, 'date', { naming: ELEMENT, library: keyedSlot });
    ok('a component the holder\'s own instance passes as a swap\'s content is drawn once, as that content, not again in the part\'s place',
      /slotOptions: \[placed\(parts\["grid"\], renderGrid/.test(dout) && !/"slot": \{ render/.test(dout), dout); }
  // (givenOf: the value a holder gives such a swap is told a component of the library's or a drawing by its key alone;
  // one with no key is refused, to the caller's refusal or thrown, never matched by its name; no-guess row 81)
  { const said = [], refuse = (why) => said.push(why), fig = { 'slot {Options}': 'Grid' };
    const thrown = (() => { try { givenOf(L.Pick, fig, L); return null; } catch (e) { return e.message; } })();
    ok('givenOf: a swap that takes content, given a value with no key, passes nothing and says why (retake at 0.135.0), thrown with no refusal to tell',
      JSON.stringify(givenOf(L.Pick, { 'slot {Options}': 'Star' }, L, undefined, undefined, { keys: { 'slot {Options}': 'k-star' } })) === '{"slotOptions":"Star"}'
      && JSON.stringify(givenOf(L.Pick, fig, L, undefined, undefined, { keys: { 'slot {Options}': 'k-grid' } })) === '{}'
      && JSON.stringify(givenOf(L.Pick, fig, L, undefined, undefined, { refuse })) === '{}' && /retake the library at 0\.135\.0/.test(said[0] || '') && /retake/.test(thrown || ''), JSON.stringify([said, thrown])); }
  // (review, NG-e: a key beats a name two pages share; a variant's keys are its own, never one prop's taken from the base)
  { const root = { kind: 'container' }, comp = (name, key) => ({ component: name, figma: { key }, props: {}, anatomy: { root, t: { kind: 'text', parent: 'root', content: 'i' } }, variants: [] });
    const icons = comp('Icons/search', 'k-icons'), forms = comp('Forms/search', 'k-forms'), slotS = { component: 'Slot', figma: { key: 'k-slot' }, props: {}, anatomy: { root }, variants: [] };
    const pickS = { component: 'Pick', figma: { key: 'k-pick' }, props: { slotOptions: { type: 'instance', figma: 'slot {Options}', swaps: ['menu/slot'] } }, anatomy: { root, menu: { kind: 'container', parent: 'root' }, 'menu/slot': { kind: 'instance', parent: 'menu', component: 'Slot', swappedBy: 'slotOptions' } }, variants: [] };
    const holder = (inner, variants = []) => ({ component: 'H', figma: { key: 'k-h' }, props: {}, anatomy: { root, p: { kind: 'instance', parent: 'root', component: 'Pick', key: 'k-pick', with: { 'slot {Options}': 'search' }, withKeys: { 'slot {Options}': 'k-forms' } }, 'p/menu': { kind: 'container', parent: 'p' }, 'p/menu/s': { kind: 'instance', parent: 'p/menu', component: inner.component, key: inner.figma.key } }, variants });
    const sw = (h) => swappedIn({ Pick: pickS, Slot: slotS, 'Icons/search': icons, 'Forms/search': forms, H: h }, pickS, pickS.props.slotOptions);
    const at = (keys) => sw(holder(forms, [{ when: { x: '1' }, set: { 'p.with': { 'slot {Options}': 'search' }, 'p.withKeys': keys } }])).unkeyed.join();
    ok('swappedIn: the holder\'s key, not the name two pages share, says which component its swap puts in',
      JSON.stringify(sw(holder(forms))) === '["Forms/search"]' && JSON.stringify(sw(holder(icons))) === '[]');
    ok('…a variant\'s keys are its own: none recorded (null) or one lacking the prop is unkeyed (retake), a local one said as local, never the base\'s',
      /retake/.test(at(null)) && /retake/.test(at({ Other: 'k-o' })) && /local component/.test(at({ 'slot {Options}': null })) && at({ 'slot {Options}': 'k-forms' }) === '');
    ok('keysStated: a variant\'s set or add states the part\'s keys whole, null too; else the base\'s; an add with none has none',
      keysStated({ 'p.withKeys': null }, null, 'p', { a: 'k' }) === null && keysStated({}, null, 'p', { a: 'k' }).a === 'k' && keysStated(null, { with: {} }, 'p', { a: 'k' }) === undefined && keysStated(null, { withKeys: { a: 'j' } }, 'p', { a: 'k' }).a === 'j');
    // (a refusal walking a placed instance's insides for the parity mapping is one build says too)
    const box = { component: 'Box', figma: { key: 'k-box' }, props: {}, anatomy: { root, pk: { kind: 'instance', parent: 'root', component: 'Pick', key: 'k-pick', with: { 'slot {Options}': 'Slot' } } }, variants: [] };
    const outer = { component: 'Outer', figma: { key: 'k-outer' }, props: {}, anatomy: { root, b: { kind: 'instance', parent: 'root', component: 'Box', key: 'k-box' }, 'b/pk': { kind: 'instance', parent: 'b', component: 'Pick', key: 'k-pick', with: { 'slot {Options}': 'Star' } } }, variants: [] };
    const LO = { Pick: pickS, Slot: slotS, 'Icons/search': icons, 'Forms/search': forms, H: holder(forms), Box: box, Outer: outer }, said = unsaidIn(outer, { library: LO });
    ok('a swap inside a placed instance given a value with no key is said by build; the parity mapping\'s walk refuses only what build says',
      said.some((u) => u.kind === 'unkeyed' && /Star/.test(u.why)) && toParity(outer, 'outer', { naming: ELEMENT, library: LO }).refused.every((w) => said.some((u) => u.why === w)), JSON.stringify(said)); }
  ok('a placeholder swap is decided per holder: a drawing passed by name is drawn as its mark, never the placeholder',
    /slotOptions: "Star"/.test(ro) && /"data-icon": typeof slotOptions === "string" \? slotOptions : "Slot"/.test(po) && /typeof slotOptions !== "string"\) && slotOptions/.test(po), po + ro);
  // and its story marks it drawn at its placeholder by default (from-code's selfSlotControl `placed`), so the reading
  // takes it back as the design's swap, never as a slot the design does not have
  const sp = propsOf(pick, L).find((x) => x.name === 'slotOptions');
  ok('a placeholder swap that takes content is marked as drawn at its placeholder by default, so it reads back as the design\'s swap',
    sp.type === 'node' && sp.swapped && JSON.stringify(sp.placed) === '{"parts":["menu/slot"],"component":"Slot"}', JSON.stringify(sp)); }

{ // the glyph of an icon a held component draws open (another library's, its glyph a box) is that component's own part:
  // mapped under it, read where the sheet writes its override, never skipped (a checkbox's toggletip info icon, 2026-11-27)
  const box = { width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const tip = { component: 'Tip', folder: 'tip', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, info: { kind: 'instance', parent: 'root', component: 'Info', width: 16, height: 16 }, 'info/v': { kind: 'graphic', parent: 'info', background: 'Icon/soft', ...box } }, variants: [] };
  const host = { component: 'Box', folder: 'box', props: { off: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tip: { kind: 'instance', parent: 'root', component: 'Tip' }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', width: 16, height: 16 }, 'tip/info/v': { kind: 'graphic', parent: 'tip/info', background: 'Icon/soft', ...box } },
    variants: [{ when: { off: true }, set: { 'tip/info/v.background': 'Icon/off' } }] };
  const L = toParity(host, 'box', { naming: ELEMENT, library: { Tip: tip, Box: host }, framework: 'web-components' }).layers, k = Object.keys(L).find((x) => / > V$/.test(x));
  ok('the glyph of an icon its held component draws open is mapped under that component, never skipped', !!k && typeof L[k] === 'string', JSON.stringify(L));
}
// (review of 2026-11-30: what is drawn inside a placed instance, an override of its part or a layer added there, says a
// gap token below 0 as the settings it is given say, by its value: no gap line)
{ const inner = { contract: 1, component: 'Inner', folder: 'inner', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', gap: 4 } }, x: { kind: 'graphic', parent: 'box', order: 0, width: 8, height: 8 }, y: { kind: 'graphic', parent: 'box', order: 1, width: 8, height: 8 } }, variants: [] };
  const mainOf = (q) => (q === 'Inner' ? inner : null), below = { ...HOUSE, belowZero: ['space/neg'] };
  const a = { root: { kind: 'container', layout: { direction: 'row' } }, in: { kind: 'instance', parent: 'root', order: 0, component: 'Inner', key: 'i' },
    'in/box': { kind: 'container', parent: 'in', order: 0, layout: { direction: 'row', gap: 'space/neg' } }, 'in/x': { kind: 'graphic', parent: 'in/box', order: 0, width: 8, height: 8 }, 'in/y': { kind: 'graphic', parent: 'in/box', order: 1, width: 8, height: 8 } };
  const b = { ...a, 'in/box': { ...a['in/box'], layout: { direction: 'row', gap: 4 } }, 'in/extra': { kind: 'container', parent: 'in', order: 1, width: 8, height: 8, layout: { direction: 'row', gap: 'space/neg' } } };
  const said = (x, settings) => JSON.stringify(insideOf(x, 'in', mainOf, { sheet: false, settings }));
  ok('insideOf: an override of a placed part, and a layer added there, say a gap token below 0 by the settings given: no gap line; unknown, a gap line',
    !/gap: var/.test(said(a, below)) && !/gap: var/.test(said(b, below)) && /gap: var\(--space-neg\)/.test(said(a, HOUSE)) && /gap: var\(--space-neg\)/.test(said(b, HOUSE))); }
// and the other way: a frame holding only shapes that a variant draws as a shape itself (a field's divider, a line at
// read-only) is a drawing, said by the markup (aria-hidden, as a graphic is), so the self leg reads its kind from the
// page there (from-code drawnShape), never from the design; a frame that holds words or a placed component is not
{ const field = (inside) => ({ component: 'Field', props: { ro: { type: 'boolean', default: false, figma: 'Read-only' } }, anatomy: { root: { kind: 'container' }, sep: { kind: 'container', parent: 'root', width: 1, height: 16 }, 'sep/line': { kind: inside, parent: 'sep', width: 16, height: 0, ...(inside === 'text' && { content: 'x' }) } },
    variants: [{ when: { ro: true }, set: { 'sep.kind': 'graphic', 'sep.shape': 'line', 'sep.width': 16, 'sep.height': 0 } }] });
  const sepOf = (html) => (/h\("div", \{ "data-part": "sep"[^}]*\}/.exec(html) || [''])[0];
  ok('a frame of shapes a variant draws as a shape is a drawing (aria-hidden); one holding words is not',
    /"aria-hidden": "true"/.test(sepOf(toElement(field('graphic'), 'field', { naming: ELEMENT, library: {} }))) && sepOf(toElement(field('text'), 'field', { naming: ELEMENT, library: {} })) !== '' && !/"aria-hidden"/.test(sepOf(toElement(field('text'), 'field', { naming: ELEMENT, library: {} }))),
    sepOf(toElement(field('graphic'), 'field', { naming: ELEMENT, library: {} })));
  // (nor one holding a slot, whose caller's content the mark would hide; nor one a combination draws as an empty frame
  // with no layout, which the markup says is a frame, a div, so the reading reads one there)
  const emptied = { ...field('graphic'), props: { ...field('graphic').props, bare: { type: 'boolean', default: false, figma: 'Bare' } }, variants: [...field('graphic').variants, { when: { bare: true }, remove: ['sep/line'] }] };
  const hidden = (x) => /"aria-hidden": "true"/.test(sepOf(toElement(x, 'field', { naming: ELEMENT, library: {} })));
  ok('…nor one holding a slot, nor one some combination draws as an empty frame with no layout', !hidden(field('slot')) && !hidden(emptied)); }

// 2026-12-11 (S2 F19): a words prop's value on a text the design spaces between paragraphs is drawn one block per
// paragraph (data-paragraph), by every renderer alike, so a newline in it starts a paragraph the sheet spaces, never
// collapsed: a lozenge's {label} spaced in its base, a message's {title} spaced only at a state; a text spaced nowhere,
// or one paragraph of its own words, stays one run
{ const lozenge = { contract: 1, component: 'Para tag', props: { label: { type: 'string', default: 'Label', figma: 'Label', sets: ['label'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', content: '{label}', width: 'hug', height: 'hug', autoResize: 'width_and_height', paragraphSpacing: 8, listSpacing: 8 } }, variants: [] };
  const message = { contract: 1, component: 'Para message', props: { title: { type: 'string', default: 'Title', figma: 'Title', sets: ['title'] }, state: { type: 'enum', values: ['default', 'hover'], default: 'default', figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 } }, title: { kind: 'text', parent: 'root', content: '{title}', width: 'hug', height: 'hug' } },
    variants: [{ when: { state: 'hover' }, set: { 'title.paragraphSpacing': 12, 'title.listSpacing': 12 } }] };
  const plain = { ...lozenge, component: 'Para plain', anatomy: { ...lozenge.anatomy, label: { ...lozenge.anatomy.label, paragraphSpacing: undefined, listSpacing: undefined } } };
  const own = { ...lozenge, component: 'Para own', props: {}, anatomy: { ...lozenge.anatomy, label: { ...lozenge.anatomy.label, content: 'Hi' } } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'para-'));
  globalThis.document = { createElement: tinyElement };
  const drawn = async (c, folder, props) => { const d = fs.mkdtempSync(path.join(dir, 'v')); fs.writeFileSync(path.join(d, 'dom.js'), DOM); fs.mkdirSync(path.join(d, folder)); fs.writeFileSync(path.join(d, folder, `${folder}.js`), toElement(c, folder, { naming: ELEMENT, library: {} })); const m = await import(path.join(d, folder, `${folder}.js`)); return Object.values(m).find((f) => typeof f === 'function' && /^render/.test(f.name))(props); };
  const words = (root) => { const t = root.children.find((k) => k.attrs['data-part'] === 'label' || k.attrs['data-part'] === 'title'); return t.kids.map((k) => (typeof k === 'string' ? k : `[${k.attrs['data-paragraph'] !== undefined ? 'p' : k.tag}:${k.kids.join('')}]`)).join(''); };
  const got = [await drawn(lozenge, 'para-tag', { label: 'a\nb' }), await drawn(message, 'para-message', { titleOption: 'a\r\nb', state: 'hover' }), await drawn(message, 'para-message', { titleOption: 'one' }), await drawn(plain, 'para-plain', { label: 'a\nb' }), await drawn(own, 'para-own', {})].map(words);
  delete globalThis.document; fs.rmSync(dir, { recursive: true, force: true });
  ok('web component: a words prop on a spaced text is one block per paragraph, at every state, one paragraph one block; unspaced or its own one paragraph, one run',
    JSON.stringify(got) === JSON.stringify(['[p:a][p:b]', '[p:a][p:b]', '[p:one]', 'a\nb', 'Hi']), JSON.stringify(got));
  // (review: words a pointer state changes stay one run; words of its own split as generated, no dead expression)
  const worded = toElement({ ...lozenge, props: { ...lozenge.props, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, variants: [{ when: { state: 'hover' }, set: { 'label.content': 'Go' } }] }, 'para-tag', { naming: ELEMENT, library: {} });
  ok('…words a pointer state changes stay one run', /data-words/.test(worded) && !/data-paragraph/.test(worded), worded);
  const ownTwo = toElement({ ...own, anatomy: { ...own.anatomy, label: { ...own.anatomy.label, content: 'a\nb' } } }, 'para-own', { naming: ELEMENT, library: {} });
  ok('…words of its own are split as generated, a list of literals', /\["a", "b"\]\.map\(\(p\) => h\('span', \{ 'data-paragraph': '' \}, p\)\)/.test(ownTwo) && !/String\("/.test(ownTwo), ownTwo);
  const react = toReact(lozenge, 'para-tag', { naming: CLASS, library: {}, stylesheet: '../styles/para-tag.css' });
  ok('React: the same split, each paragraph a keyed span', /\{String\(label \?\? ''\)\.split\(\/\\r\\n\|\\r\|\\n\|\\u2029\/\)\.map\(\(p, i\) => <span key=\{i\} data-paragraph="">\{p\}<\/span>\)\}/.test(react) && !/data-paragraph/.test(toReact(plain, 'para-plain', { naming: CLASS, library: {}, stylesheet: '../styles/para-plain.css' })), react);
  if (hasPhp) {
    const d = snippets([['para-tag', lozenge], ['para-message', message]]);
    try {
      const [a, b, c] = render(d, [['para-tag', { label: 'a\nb' }], ['para-message', { titleOption: 'x<y\r\nz', state: 'hover' }], ['para-tag', {}]]);
      ok('Kirby: the same split, each paragraph escaped', lints(path.join(d, 'para-tag', 'para-tag.php')) && /<span data-paragraph>a<\/span><span data-paragraph>b<\/span>/.test(a) && /<span data-paragraph>x&lt;y<\/span><span data-paragraph>z<\/span>/.test(b) && /<span data-paragraph>Label<\/span>/.test(c), JSON.stringify([a, b, c]));
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  }
}
// report b423ea43: a text whose words carry more than one colour (colorRanges) is a span per run, cut where any
// combination's runs start or end, on the design's own words alone; a prop's words are the caller's: a gap, said
{ const runs = (more = {}) => ({ component: 'Count', folder: 'count', props: { muted: { type: 'boolean', default: false, figma: 'Muted' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '50 jobs of 586', color: 'Text/primary', colorRanges: [{ start: 0, end: 7, color: 'Text/primary' }, { start: 7, end: 14, color: 'Text/muted' }], ...more } }, variants: [{ when: { muted: true }, set: { 'label.colorRanges': [{ start: 0, end: 2, color: 'Text/muted' }, { start: 2, end: 14, color: 'Text/primary' }] } }] });
  const out = toElement(runs(), 'count', { naming: ELEMENT, library: {} });
  ok('a text of several colours is a span per run, cut where any combination\'s runs start or end, its words the design\'s',
    /h\("span", \{ "data-run": "0" \},\s*"50"\)/.test(out) && /h\("span", \{ "data-run": "1" \},\s*" jobs"\)/.test(out) && /h\("span", \{ "data-run": "2" \},\s*" of 586"\)/.test(out), out);
  ok('…in JSX as plain spans', /<span data-run="2">\{" of 586"\}<\/span>|<span data-run="2"> of 586<\/span>/.test(toReact(runs(), 'count', { naming: CLASS, library: {} })), toReact(runs(), 'count', { naming: CLASS, library: {} }));
  ok('…in a Kirby snippet with nothing between the runs, as a line break there is a space on the page', /<span data-run="0"><\?= esc\('50'\) \?><\/span><span data-run="1"><\?= esc\(' jobs'\) \?><\/span>/.test(toSnippet(runs(), 'count', { naming: KIRBY, library: {} })), toSnippet(runs(), 'count', { naming: KIRBY, library: {} }));
  const bound = { ...runs({ content: '{label}' }), props: { label: { type: 'string', default: '50 jobs of 586', figma: 'Label', sets: ['label'] } }, variants: [] };
  const b = toElement(bound, 'count', { naming: ELEMENT, library: {} });
  ok('…a text a prop gives its words holds no runs, and its colour runs are said as a gap', !/data-run/.test(b) && /Label's colour runs/.test(b), b);
  const plain = toElement({ ...runs(), variants: [], anatomy: { ...runs().anatomy, label: { kind: 'text', parent: 'root', content: '50 jobs of 586', color: 'Text/primary' } } }, 'count', { naming: ELEMENT, library: {} });
  ok('…and a text of one colour stays one text', !/data-run/.test(plain) && !/colour runs/.test(plain), plain); }

/* ── a vector drawn as an SVG of its paths (S2 F25) ── */
{ // an open path, or a stroke along a path, no clip or mask draws: an svg of its own paths in its own pixels, its corners
  // rounded vertex by vertex drawn as arcs, made in SVG's namespace by dom.js (an svg made as HTML draws nothing); a
  // closed fill alone stays the empty span its clip cuts; and a variant that turns it into a box keeps the span throughout
  const NS = [];
  globalThis.document = { createElement: tinyElement, createElementNS: (ns, tag) => { NS.push([ns, tag]); return tinyElement(tag); } };
  const find = (root, f) => { if (f(root)) return root; for (const k of root.kids || []) if (typeof k !== 'string') { const x = find(k, f); if (x) return x; } return null; };
  const tri = [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }];
  const pin = (o = {}, variants = []) => ({ component: 'Pin', folder: 'pin', props: { on: { type: 'boolean', default: false, figma: 'On' } }, variants, anatomy: { root: { kind: 'container' },
    wave: { kind: 'graphic', parent: 'root', order: 0, width: 20, height: 4, paths: [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], border: { color: 'Line/x', width: 2 } },
    tip: { kind: 'graphic', parent: 'root', order: 1, width: 15, height: 9, paths: tri, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], background: 'Fill/x', border: { color: 'Line/x', width: 1, align: 'center' }, ...o },
    dot: { kind: 'graphic', parent: 'root', order: 2, width: 15, height: 9, paths: tri, background: 'Fill/x' } } });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vector-svg-'));
  try {
    const draw = async (c, name) => { const dir = path.join(tmp, name); fs.mkdirSync(path.join(dir, 'pin'), { recursive: true }); fs.writeFileSync(path.join(dir, 'dom.js'), DOM); fs.writeFileSync(path.join(dir, 'pin', 'pin.js'), toElement(c, 'pin', { naming: ELEMENT, library: {} })); return (await import(path.join(dir, 'pin', 'pin.js'))).renderPin({}); };
    const d = await draw(pin(), 'a'), part = (x, id) => find(x, (y) => y.attrs && y.attrs['data-part'] === id);
    const wave = part(d, 'wave'), tip = part(d, 'tip'), dot = part(d, 'dot');
    // covers to-code: vector-shape
    ok('a vector no clip or mask draws is an svg of its own paths in its own pixels, stretched over its box and drawn past it, made in SVG\'s namespace; its rounded corners arcs in its path',
      !!wave && wave.tag === 'svg' && 'data-vector' in wave.attrs && wave.attrs.viewBox === '0 0 20 4' && wave.attrs.preserveAspectRatio === 'none' && wave.attrs.overflow === 'visible' && wave.attrs['aria-hidden'] === 'true'
      && wave.kids.length === 1 && wave.kids[0].tag === 'path' && wave.kids[0].attrs.d === 'M 0 4 L 10 0 L 20 4'
      && !!tip && tip.tag === 'svg' && / A 1 1 0 0 1 /.test(tip.kids[0].attrs.d) && NS.filter(([ns]) => ns === 'http://www.w3.org/2000/svg').length >= 4
      && !!dot && dot.tag === 'span' && !dot.kids.length, JSON.stringify([wave && wave.attrs, tip && tip.kids[0] && tip.kids[0].attrs, dot && dot.tag]));
    const boxed = await draw(pin({}, []), 'b0');
    const turned = await draw({ ...pin(), variants: [{ when: { on: true }, set: { 'tip.border': { color: 'Line/x', width: 1 } } }] }, 'b');
    ok('…and a vector a variant strokes inside its closed path (a box\'s stroke there) is the span throughout, so the markup holds one drawing the sheet paints at every combination',
      part(boxed, 'tip').tag === 'svg' && part(turned, 'tip').tag === 'span' && part(turned, 'wave').tag === 'svg');
    const resized = await draw({ ...pin(), variants: [{ when: { on: true }, set: { 'wave.width': 40 } }] }, 'c');
    ok('…and one a variant resizes keeps the span too: one viewBox would stretch its stroke (review)', part(resized, 'wave').tag === 'span');
    // (review) a held vector's stroke overridden two placed components deep, where no sheet reaches: inline, as the path's stroke
    { const v = { kind: 'graphic', width: 20, height: 4, paths: [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], border: { color: 'Line/a', width: 2 } };
      const line = { component: 'Line', folder: 'line', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, v: { ...v, parent: 'root' } }, variants: [] };
      const mid = { component: 'Mid', folder: 'mid', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, line: { kind: 'instance', parent: 'root', component: 'Line' }, 'line/v': { ...v, parent: 'line' } }, variants: [] };
      const host = { component: 'Host', folder: 'host', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mid: { kind: 'instance', parent: 'root', component: 'Mid' }, 'mid/line': { kind: 'instance', parent: 'mid', component: 'Line' }, 'mid/line/v': { ...v, parent: 'mid/line', border: { color: 'Line/b', width: 2 } } }, variants: [] };
      const out = toElement(host, 'host', { naming: ELEMENT, library: { Line: line, Mid: mid, Host: host } });
      ok('…an override of its stroke two placed components deep is inline as the path\'s stroke, never a box ring', /"v": \{ attrs: \{ "style": "stroke: var\(--line-b\)" \} \}/.test(out) && !/box-shadow/.test(out), out.split('\n').filter((l) => /line-b/.test(l)).join('\n')); }
    ok('React writes the same svg, its attributes as React spells them', /<svg[^>]*data-vector[^>]*viewBox="0 0 20 4"[^>]*preserveAspectRatio="none"[^>]*>\s*<path d="M 0 4 L 10 0 L 20 4"/.test(toReact(pin(), 'pin', { naming: CLASS, library: {}, stylesheet: '../styles/pin.css' })), toReact(pin(), 'pin', { naming: CLASS, library: {}, stylesheet: '../styles/pin.css' }).slice(0, 1500));
  } finally { delete globalThis.document; fs.rmSync(tmp, { recursive: true, force: true }); }
}

// (S2 H1, report e6110015) figma-standard rule 40: an icon-only control's accessible name is its caller's, in code;
// Figma states none (delegated by the person, agreed between the round-trip session and a project's session, 2026-12-17). Its
// generated type requires `label`, written as the control's aria-label, a caller's own aria-label kept where none is
// given; a holder that places one requires a name per placed control (camelCase part id + Label) and passes it down.
// What React's type requires is no gap (eval lists it, requiredIn); the snippet, which nothing types, still says it
{ const S = { ...HOUSE, elements: { 'Icon button': 'button' } };
  const ib = PROJECTS.recordSettings({ contract: 1, component: 'Icon button', folder: 'icon-button', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'graphic', parent: 'root' } }, variants: [] }, S);
  const bar = PROJECTS.recordSettings({ contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container' },
    close: { kind: 'instance', component: 'Icon button', parent: 'root', order: 0 }, 'icon-button_2': { kind: 'instance', component: 'Icon button', parent: 'root', order: 1 } }, variants: [] }, S);
  const lib = { 'Icon button': ib, Bar: bar };
  const r = toReact(ib, 'icon-button', { naming: CLASS, library: lib }), w = toElement(ib, 'icon-button', { naming: ELEMENT, library: lib }), k = toSnippet(ib, 'icon-button', { naming: KIRBY, library: lib });
  ok('rule 40: an icon-only control requires `label` from its caller, written as its aria-label (a caller\'s own kept), with no Figma prop; React\'s type requires it, so it is no gap',
    /^  label: string;$/m.test(r) && /<button [^>]*aria-label=\{label \?\? rest\["aria-label"\]\}/.test(r) && !/'aria-label': string/.test(r)
    && /h\("button", \{ \.\.\.rest, [^)]*"aria-label": label \?\? rest\["aria-label"\]/.test(w) && /export function renderIconButton\(\{ [^}]*\blabel, /.test(w)
    && /\$label = \$label \?\? \(\$attrs\['aria-label'\] \?\? null\);/.test(k) && /_attrs\(array_diff_key\(\$attrs \?\? \[\], \['aria-label' => true\]\)\)/.test(k)
    && !unsaidOf(ib, lib).some((u) => u.kind === 'accessible-name') && JSON.stringify(requiredIn(ib, { library: lib })) === '[{"at":"root","name":"label"}]', [r, w, k].join('\n----\n'));
  ok('…the snippet, which no type makes its caller give it, says it in its own gaps', /frontend-build: label: its accessible name, its caller's to give/.test(k), k);
  const br = toReact(bar, 'bar', { naming: CLASS, library: lib }), bw = toElement(bar, 'bar', { naming: ELEMENT, library: lib }), bk = toSnippet(bar, 'bar', { naming: KIRBY, library: lib });
  ok('…a holder requires one name per placed control, camelCase(part id) + Label, and passes each down as that control\'s label (React, element, snippet)',
    /^  closeLabel: string;$/m.test(br) && /^  iconButton_2Label: string;$/m.test(br) && /<IconButton className="ds-bar__close" label=\{closeLabel\} \/>/.test(br) && /label=\{iconButton_2Label\}/.test(br)
    && /renderIconButton, \{ label: closeLabel \}/.test(bw) && /renderIconButton, \{ label: iconButton_2Label \}/.test(bw)
    && /\$closeLabel = \$closeLabel \?\? null;/.test(bk) && /'label' => \$closeLabel/.test(bk)
    && !unsaidOf(bar, lib).some((u) => u.kind === 'accessible-name') && JSON.stringify(requiredIn(bar, { library: lib })) === '[{"at":"close","name":"closeLabel"},{"at":"icon-button_2","name":"iconButton_2Label"}]', [br, bw, bk].join('\n----\n'));
  // (a holder of a holder: the inner holder's names, each prefixed by the part that places it)
  const card = PROJECTS.recordSettings({ contract: 1, component: 'Card', folder: 'card', props: {}, anatomy: { root: { kind: 'container' }, toolbar: { kind: 'instance', component: 'Bar', parent: 'root' } }, variants: [] }, S);
  const cr = toReact(card, 'card', { naming: CLASS, library: { ...lib, Card: card } });
  ok('…and a holder of a holder requires each of its names, prefixed by the part, and passes them down', /^  toolbarCloseLabel: string;$/m.test(cr) && /closeLabel=\{toolbarCloseLabel\}/.test(cr) && /iconButton_2Label=\{toolbarIconButton_2Label\}/.test(cr), cr);
  // (a variant that swaps a placed control for one that requires no name, a worded Link: none passed to that one)
  const link = PROJECTS.recordSettings({ contract: 1, component: 'Link', folder: 'link', props: {}, anatomy: { root: { kind: 'container' }, words: { kind: 'text', parent: 'root', content: 'Go' } }, variants: [] }, S);
  const sw = PROJECTS.recordSettings({ contract: 1, component: 'Swap', folder: 'swap', props: { linked: { type: 'boolean', default: false, figma: 'Linked' } }, anatomy: { root: { kind: 'container' }, close: { kind: 'instance', component: 'Icon button', parent: 'root' } }, variants: [{ when: { linked: true }, set: { 'close.component': 'Link' } }] }, S);
  const sr = toReact(sw, 'swap', { naming: CLASS, library: { ...lib, Link: link, Swap: sw } });
  ok('…a variant that swaps the control for one that requires no name passes it none', /<IconButton [^>]*label=\{closeLabel\}/.test(sr) && /<Link [^>]*\/>/.test(sr) && !/<Link [^>]*label=/.test(sr), sr);
  // (a Figma prop of the caller name's own, an icon-only control's old Label, keeps its own place under another name)
  const old = PROJECTS.recordSettings({ ...ib, props: { label: { type: 'string', figma: 'Label', default: 'Label' } } }, S);
  const or = toReact(old, 'icon-button', { naming: CLASS, library: { 'Icon button': old } });
  ok('…a Figma prop that shares the caller\'s name is renamed off it, never taken for the name', /^  label: string;$/m.test(or) && /^  labelOption\?: string;$/m.test(or) && /aria-label=\{label \?\? rest\["aria-label"\]\}/.test(or) && /labelOption: Figma's Label shares its name with the accessible name its caller gives/.test(or), or);
  // (a control with words of its own requires none)
  const drawn = PROJECTS.recordSettings({ ...ib, anatomy: { ...ib.anatomy, words: { kind: 'text', parent: 'root', content: 'Go' } } }, S);
  ok('…never a control that draws words of its own', !/label/.test(toReact(drawn, 'icon-button', { naming: CLASS, library: { 'Icon button': drawn } }).replace(/aria-labelledby/g, '')) && !requiredIn(drawn, { library: {} }).length); }
// (S2 F45) a text prop the design declares and binds to no layer (a value indicator's Label text, its words a literal)
// is carried on a custom element as its own attribute wherever it is given otherwise than its stated default (with none
// stated, it has none in code: any value passed, the empty one too, is carried), so what a
// holder gives it is in the code though it draws nothing, as in the design; a bound one stays its layer's words; never
// as a data- attribute (class naming, or a name HTML takes), which a reading takes for an axis's value
{ const ind = { contract: 1, component: 'Ind', props: { labelText: { type: 'string', figma: 'Label text' }, note: { type: 'string', figma: 'Note', default: '50' }, title: { type: 'string', figma: 'Title', sets: ['words'] }, hidden: { type: 'string', figma: 'Hidden' } },
    anatomy: { root: { kind: 'container' }, words: { kind: 'text', parent: 'root', content: '{title}' } }, variants: [] };
  const w = toElement(ind, 'ind', { naming: ELEMENT, library: {} }), r = toReact(ind, 'ind', { naming: CLASS, library: {} }), k = toSnippet(ind, 'ind', { naming: KIRBY, library: {} });
  ok('a text prop bound to no layer is carried on a custom element as its own attribute where given otherwise than its default; none bound, none in class naming, none as data-',
    /"label-text": labelText != null \? labelText : undefined/.test(w) && /[ "]note"?: note !== "50" \? note : undefined/.test(w) && /<\?= \$labelText != null \? ' label-text="' \. esc\(\$labelText, 'attr'\)/.test(k)
    && /\{ labelText, note = "50",/.test(w) && /\$labelText = \$labelText \?\? null;/.test(k)
    && !/"title":|"data-title"|"data-hidden"|"hidden": hidden/.test(w) && !/label-text|data-note/.test(r), [w, r, k].join('\n----\n')); }
// S2 I9 review: a swap of a drawing whose layer a boolean of the component shows (a list item's divider type, its divider
// shown by "Show divider") is carried on a custom element as its own attribute where given otherwise than its default, as
// F45's text prop is, so what a holder gives it is in the code where the boolean hides the layer, as Figma keeps it on
// the hidden layer; a swap no boolean shows is not carried (its drawing says it)
{ const item = { contract: 1, component: 'Item', props: { showDivider: { type: 'boolean', default: false, figma: 'Show divider', shows: ['divider'] }, swapDivider: { type: 'instance', figma: 'Swap divider', swaps: ['divider'] }, icon: { type: 'instance', figma: 'Icon', swaps: ['glyph'] } },
    anatomy: { root: { kind: 'container' }, divider: { kind: 'instance', parent: 'root', component: 'Rule/Full' }, glyph: { kind: 'instance', parent: 'root', component: 'Star' } }, variants: [] };
  const w = toElement(item, 'item', { naming: ELEMENT, library: {} });
  ok('a drawing\'s swap a boolean shows is carried on a custom element where given otherwise than its default; one no boolean shows is not',
    /"swap-divider": swapDivider !== "Rule\/Full" \? swapDivider : undefined/.test(w) && !/"icon": icon !== /.test(w), w); }
// report 222df2f3: an icon's glyph colour the contract records beside its parts (derive's glyphs) changes no markup: no
// wrapper, no span, the icon drawn as before, its colour the sheet's `color` on the icon's own element (test-to-code)
{
  const sel = { contract: 1, component: 'Select', props: {}, variants: [],
    anatomy: { root: { kind: 'container' }, chevron: { kind: 'instance', parent: 'root', component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' } } } };
  const withGlyphs = { ...sel, glyphs: [{ component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, glyph: 'Icon/strong' }] };
  ok('a contract\'s glyph colour records draw the same markup, element and React, no span added',
    toElement(withGlyphs, 'select', { naming: ELEMENT, library: { Select: withGlyphs } }) === toElement(sel, 'select', { naming: ELEMENT, library: { Select: sel } })
    && toReact(withGlyphs, 'select', { naming: CLASS, library: { Select: withGlyphs } }) === toReact(sel, 'select', { naming: CLASS, library: { Select: sel } }));
}

// report 3112f751: an icon of the project's own icon page is drawn through the project's icon component, called as its
// own markup says, by the file paths.icons holds for its set and Size; each fact taken away is a gap, never a guess
{
  const { projectIcons, ICONS, ownIconOf } = await import('./to-markup.mjs');
  const made = (o = {}) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'own-icons-')), comps = path.join(root, 'components'), icons = path.join(comps, 'icon', 'icons');
    fs.mkdirSync(icons, { recursive: true });
    for (const f of o.files || ['building-2-16.svg', 'building-2-20.svg', 'map-pin-20.svg']) fs.writeFileSync(path.join(icons, f), '<svg/>');
    fs.writeFileSync(path.join(comps, 'icon', 'icon.php'), o.snippet ?? "<?php\n$size = (string)($size ?? '20');\n$name = (string)($name ?? '');\n$file = __DIR__ . '/icons/' . $name . '-' . preg_replace('/\\D/', '', $size) . '.svg';\n?>\n<ds-icon><?= is_file($file) ? file_get_contents($file) : '' ?></ds-icon>\n");
    const tokens = o.tokens || { _meta: { sources: { L: { file: 'UI library', owns: { icons: ['building-2', 'map-pin'], iconPage: '❖ Icon' } } } } };
    return { icons: o.noIcons ? null : icons, components: comps, tokens, naming: KIRBY, framework: 'kirby' };
  };
  const withIcons = (lib, facts) => { const I = projectIcons(facts); if (I) Object.defineProperty(lib, ICONS, { value: I }); return lib; };
  const avatar = { contract: 1, component: 'Avatar', props: { size: { type: 'enum', values: ['sm', 'md'], figmaValues: ['sm', 'md'], default: 'sm', figma: 'Size' } },
    anatomy: { root: { kind: 'container', width: 48, height: 48 }, icon: { kind: 'instance', parent: 'root', component: 'Icon/building-2', key: 'kb2', with: { Size: '16' }, width: 16, height: 16, order: 0 },
      'icon/icon': { kind: 'graphic', parent: 'icon', width: 14, height: 13, background: 'Icon/Neutral/soft', order: 0 },
      image: { kind: 'graphic', parent: 'root', width: 48, height: 48, shape: 'rectangle', constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 0, y: 0 }, order: 1 } },
    variants: [{ when: { size: 'md' }, set: { 'icon.with': { Size: '20' } } }] };
  const card = { contract: 1, component: 'Card', props: { iconSwap: { type: 'instance', figma: 'Icon swap', swaps: ['icon'] } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/map-pin', key: 'kmp', with: { Size: '20' }, order: 0 } }, variants: [] };
  const draw = (c, folder, facts) => { const lib = withIcons({ [c.component]: c }, facts); return { k: toSnippet(c, folder, { naming: KIRBY, library: lib }), u: unsaidOf(c, lib), m: toParity(c, folder, { naming: KIRBY, library: lib, framework: 'kirby' }), lib }; };
  const all = draw(avatar, 'avatar', made());
  ok('the project\'s own icon is drawn through its icon component, called as its snippet says, at each variant\'s Size; its glyph boxes and the another-library note gone, its insides the icon component\'s in the mapping',
    all.k.includes("<?php snippet('ds/icon', ['name' => 'building-2', 'size' => ($size === 'md') ? '20' : '16']) ?>") && !/another library's/.test(all.k) && !/data-part="icon-icon"/.test(all.k)
    && /drawn by the project's icon component/.test(JSON.stringify(all.m.layers['Icon > Icon'])) && !all.u.some((x) => x.kind === 'own-icon' || x.kind === 'unread-library'), all.k);
  // (its box kept: from-code reads its size, place and radius back, and a part left out is a row on every leg, 3112f751)
  ok('a shape the design draws nothing in is drawn as its box, its mapping reads it, and what it holds is a line of the gap list, not unsaidOf\'s',
    /data-part="image"/.test(all.k) && /a shape the design draws nothing in[^\n]*drawn as its box/.test(all.k) && !all.u.some((x) => x.at === 'image')
    && typeof all.m.layers.Image === 'string' && /image/.test(all.m.layers.Image), JSON.stringify(all.m.layers.Image) + all.k);
  const none = draw(avatar, 'avatar', made({ noIcons: true }));
  ok('no paths.icons: no icon is taken for the project\'s, no call written, the icon drawn from its layers and said another library\'s',
    projectIcons(made({ noIcons: true })) === null && !/snippet\('ds\/icon'/.test(none.k) && /another library's/.test(none.k) && /data-part="icon-icon"/.test(none.k), none.k);
  const gone = draw(avatar, 'avatar', made({ files: ['building-2-16.svg', 'map-pin-20.svg'] }));
  ok('an icon file paths.icons does not hold: no call written, the gap names the file, as unsaidOf\'s',
    !/snippet\('ds\/icon'/.test(gone.k) && gone.u.some((x) => x.at === 'icon' && x.kind === 'own-icon' && /no building-2-20\.svg in paths\.icons/.test(x.why)) && /no building-2-20\.svg in paths\.icons/.test(gone.k) && !/another library's/.test(gone.k), gone.k);
  const mute = draw(avatar, 'avatar', made({ snippet: "<?php\n?>\n<ds-icon></ds-icon>\n" }));
  ok('an icon component whose markup says no call: none written, said as unsaidOf\'s gap, never a call guessed by its name',
    !/snippet\('ds\/icon'/.test(mute.k) && mute.u.some((x) => x.kind === 'own-icon' && /how it is called is not known/.test(x.why)) && ownIconOf(avatar, 'icon', mute.lib).why, mute.k);
  const cd = draw(card, 'card', made());
  ok('an icon a prop swaps, its default the project\'s own: the set\'s name its default, the caller\'s glyph drawn through the icon component, no unread-library gap',
    /\$iconSwap = \$iconSwap \?\? 'map-pin';/.test(cd.k) && cd.k.includes("<?php snippet('ds/icon', ['name' => $iconSwap, 'size' => '20']) ?>") && !cd.u.some((x) => x.kind === 'unread-library') && !/a library the project does not read/.test(cd.k), cd.k);
  const cdNone = draw(card, 'card', made({ noIcons: true }));
  ok('and with no paths.icons, that prop\'s icon stays a mark of the component\'s name, said',
    /\$iconSwap = \$iconSwap \?\? 'Icon\/map-pin';/.test(cdNone.k) && !/snippet\('ds\/icon'/.test(cdNone.k) && /a library the project does not read/.test(cdNone.k), cdNone.k);
  // two sets of one name (the store files each under a suffix of its key, owns.iconFiles): the instance's own set's
  // file, found by the key it records, never the namesake's, nor the gap a name held twice is by name alone
  const twin = { _meta: { sources: { L: { file: 'UI library', owns: { icons: ['building-2', 'building-2', 'map-pin'], iconPage: '❖ Icon',
    iconFiles: { kb2: { 16: 'building-2-kb2aaa-16.svg', 20: 'building-2-kb2aaa-20.svg' }, kzz: { 16: 'building-2-kzzbbb-16.svg', 20: 'building-2-kzzbbb-20.svg' } } } } } } };
  const twinFiles = ['building-2-kb2aaa-16.svg', 'building-2-kb2aaa-20.svg', 'building-2-kzzbbb-16.svg', 'building-2-kzzbbb-20.svg', 'map-pin-20.svg'];
  const tw = draw(avatar, 'avatar', made({ tokens: twin, files: twinFiles }));
  ok('two icon sets of one name: the placed one drawn from its own key\'s file, its stem the call\'s name, never its namesake\'s',
    tw.k.includes("<?php snippet('ds/icon', ['name' => 'building-2-kb2aaa', 'size' => ($size === 'md') ? '20' : '16']) ?>") && !/kzzbbb/.test(tw.k) && !tw.u.some((x) => x.kind === 'own-icon' || x.kind === 'unread-library'), tw.k + JSON.stringify(tw.u));
  const twNoKey = draw({ ...avatar, anatomy: { ...avatar.anatomy, icon: { ...avatar.anatomy.icon, key: 'kother' } } }, 'avatar', made({ tokens: twin, files: twinFiles }));
  ok('and an instance whose key the store files no icon under: by its name, held twice, none taken for the project\'s',
    !/snippet\('ds\/icon'/.test(twNoKey.k), twNoKey.k);
  ok('another framework\'s call is not known: the icon is the project\'s, said so, never drawn as another library\'s nor called',
    ((r) => !/another library's/.test(r) && !/ds\/icon/.test(r) && unsaidOf(avatar, withIcons({ Avatar: avatar }, { ...made(), framework: 'vue' })).some((x) => x.kind === 'own-icon' && /vue/.test(x.why)))(toElement(avatar, 'avatar', { naming: ELEMENT, library: withIcons({ Avatar: avatar }, { ...made(), framework: 'vue' }) })));

  // 2026-12-15 (the person's ruling): web components and React draw the stored SVG itself in place, one tree for both,
  // under the mark a reading takes back as the instance: data-icon, its key, its Size
  const { svgTree } = await import('./to-markup.mjs');
  const glyph = (n) => `<svg width="${n}" height="${n}" viewBox="0 0 ${n} ${n}" fill="none" xmlns="http://www.w3.org/2000/svg">\n<path fill-rule="evenodd" clip-rule="evenodd" d="M0 0H${n}" fill="currentColor"/>\n</svg>\n`;
  const real = (o = {}) => { const f = made({ ...o, files: [] }), files = o.files || ['building-2-16.svg', 'building-2-20.svg', 'map-pin-20.svg']; for (const x of files) fs.writeFileSync(path.join(f.icons, x), o.body || glyph(x.match(/-(\d+)\.svg$/)[1])); return { ...f, framework: o.framework || 'web-components' }; };
  const wcLib = withIcons({ Avatar: avatar }, real()), wc = toElement(avatar, 'avatar', { naming: ELEMENT, library: wcLib });
  ok('web components: the project\'s own icon is its stored SVG in place, each Size\'s file at its variant, under a mark naming it, its key and its Size; no own-icon or unread-library gap',
    /h\("span", \{ "data-part": "icon", "data-icon": "Icon\/building-2", "data-key": "kb2", "data-with": \(size === "md"\) \? "\{\\"Size\\":\\"20\\"\}" : "\{\\"Size\\":\\"16\\"\}" \}/.test(wc)
    && /=== "building-2-20\.svg"\) && h\("svg", \{ viewBox: "0 0 20 20", fill: "none", xmlns: "http:\/\/www\.w3\.org\/2000\/svg", width: "100%", height: "100%", display: "block", "aria-hidden": "true", "data-own-icon": true \}/.test(wc) && /h\("path", \{ "fill-rule": "evenodd", "clip-rule": "evenodd"/.test(wc) && !/data-part": "icon-icon"/.test(wc)
    && !unsaidOf(avatar, wcLib).some((x) => x.kind === 'own-icon' || x.kind === 'unread-library')
    && JSON.stringify(toParity(avatar, 'avatar', { naming: ELEMENT, library: wcLib, framework: 'web-components' }).layers['Icon > Icon']) === '{"skip":"drawn by the project\'s stored icon, in Icon"}', wc);
  ok('…and dom.js makes the svg and its paths in SVG\'s namespace', /\["svg","g","path"/.test(DOM) && /createElementNS\('http:\/\/www\.w3\.org\/2000\/svg', tag\)/.test(DOM));
  const rxLib = withIcons({ Avatar: avatar }, real({ framework: 'react' })), rx = toReact(avatar, 'avatar', { naming: CLASS, library: rxLib });
  ok('React: the same SVG in place, its attributes as JSX names them (clipRule), never set as HTML, under the same mark',
    /data-icon="Icon\/building-2" data-key="kb2" data-with=\{/.test(rx) && /<svg viewBox="0 0 16 16" fill="none" xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="100%" height="100%" display="block" aria-hidden="true" data-own-icon>/.test(rx)
    && /<path fillRule="evenodd" clipRule="evenodd" d="M0 0H16" fill="currentColor"><\/path>/.test(rx) && !/dangerouslySetInnerHTML|clip-rule/.test(rx)
    && !unsaidOf(avatar, rxLib).some((x) => x.kind === 'own-icon' || x.kind === 'unread-library'), rx);
  const cdLib = withIcons({ Card: card }, real()), cdw = toElement(card, 'card', { naming: ELEMENT, library: cdLib });
  ok('an icon a prop swaps: the stored SVG where the caller passes the design\'s own (its default the component\'s name), the mark of the caller\'s glyph elsewhere, said',
    /iconSwap = "Icon\/map-pin"/.test(cdw) && /\(iconSwap == null \|\| iconSwap === "Icon\/map-pin"\) && h\("span", \{ "data-part": "icon", "data-icon": iconSwap, "data-key": "kmp", "data-with": "\{\\"Size\\":\\"20\\"\}" \},\s*h\("svg"/.test(cdw)
    && /\(!\(iconSwap == null \|\| iconSwap === "Icon\/map-pin"\)\) && h\("span", \{ "data-part": "icon", "data-icon": iconSwap \}\)/.test(cdw) && /draw what its iconSwap names where it is not Icon\/map-pin/.test(cdw), cdw);
  const noFile = withIcons({ Avatar: avatar }, real({ files: ['building-2-16.svg'] }));
  ok('in place too, a file paths.icons does not hold is the own-icon gap, nothing drawn in place, never another size\'s',
    unsaidOf(avatar, noFile).some((x) => x.kind === 'own-icon' && /no building-2-20\.svg in paths\.icons/.test(x.why)) && !/h\("svg"/.test(toElement(avatar, 'avatar', { naming: ELEMENT, library: noFile })));
  const unsized = { ...avatar, anatomy: { ...avatar.anatomy, icon: { ...avatar.anatomy.icon, with: {} } }, variants: [] };
  ok('…and so is an icon given no Size', unsaidOf(unsized, withIcons({ Avatar: unsized }, real())).some((x) => x.kind === 'own-icon' && /no Size/.test(x.why)));
  // (an icon set with no Size property, one component of its name at one frame size, as a library's icon page holds
  // its glyphs: the store records that size (owns.iconSizes) and names its one file by it, so it is stated, never a
  // guess; two components of one name share one file, which holds one of them, and stay the gap)
  const sole = (iconSizes) => { const f = real({ files: ['building-2-24.svg'] }); f.tokens._meta.sources.L.owns.iconSizes = iconSizes; return withIcons({ Avatar: unsized }, f); };
  const soleLib = sole({ 'building-2': [24] }), soleWc = toElement(unsized, 'avatar', { naming: ELEMENT, library: soleLib });
  ok('an icon set with no Size, one component at one size the store records: its one file drawn in place, no Size mark, no gap',
    !unsaidOf(unsized, soleLib).some((x) => x.kind === 'own-icon') && /h\("svg", \{ viewBox: "0 0 24 24", fill: "none", xmlns: "http:\/\/www\.w3\.org\/2000\/svg", width: "100%", height: "100%", display: "block"/.test(soleWc) && /"data-icon": "Icon\/building-2", "data-key": "kb2" \}/.test(soleWc) && !/data-with/.test(soleWc), soleWc);
  // (2026-12-15: the file's own 24 drew past a 20 box, material3's icons at 18, 20, 32 and 40 rendered 24 x 24: the svg
  // fills the mark the sheet sizes from the placed layer's box, over the file's viewBox, or its width and height where it
  // states none; nothing inside it is resized)
  const at20 = { ...unsized, anatomy: { ...unsized.anatomy, icon: { ...unsized.anatomy.icon, width: 20, height: 20 } } };
  const noBox = (() => { const f = real({ files: ['building-2-24.svg'], body: '<svg width="24" height="24" xmlns="http://www.w3.org/2000/svg"><path width="3" d="M0 0"/></svg>' }); f.tokens._meta.sources.L.owns.iconSizes = { 'building-2': [24] }; return withIcons({ Avatar: at20 }, f); })();
  const at20Wc = toElement(at20, 'avatar', { naming: ELEMENT, library: soleLib }), noBoxWc = toElement(at20, 'avatar', { naming: ELEMENT, library: noBox });
  ok('the stored SVG takes the size the design places it at, never its file\'s: the whole mark the sheet sizes, its viewBox kept, or made from its width and height where it states none',
    /h\("svg", \{ viewBox: "0 0 24 24", fill: "none", xmlns: "http:\/\/www\.w3\.org\/2000\/svg", width: "100%", height: "100%", display: "block"/.test(at20Wc) && !/width: "24"|height: "24"/.test(at20Wc)
    && /h\("svg", \{ xmlns: "http:\/\/www\.w3\.org\/2000\/svg", viewBox: "0 0 24 24", width: "100%", height: "100%"/.test(noBoxWc) && /h\("path", \{ width: "3", d: "M0 0" \}/.test(noBoxWc), `${at20Wc}\n${noBoxWc}`);
  const twoLib = sole({ 'building-2': [24, 24] });
  ok('…two components of that name, one file holding one of them: the gap names both, nothing drawn in place',
    unsaidOf(unsized, twoLib).some((x) => x.kind === 'own-icon' && /2 components named building-2 on the icon page and one building-2-24\.svg/.test(x.why)) && !/h\("svg"/.test(toElement(unsized, 'avatar', { naming: ELEMENT, library: twoLib })));
  // (two sets of one name the store files by key, owns.iconFiles: in place, the instance's own set's file, and its one
  // size the key's own files', never the name's; the two components of the name are no gap there)
  const keyedFiles = { kb2: { 24: 'building-2-kb2aaa-24.svg' }, kzz: { 24: 'building-2-kzzbbb-24.svg' } };
  const keyedLib = (() => { const f = real({ files: ['building-2-kb2aaa-24.svg', 'building-2-kzzbbb-24.svg'], body: '<svg viewBox="0 0 24 24"><path d="M1 1"/></svg>' }); Object.assign(f.tokens._meta.sources.L.owns, { iconSizes: { 'building-2': [24, 24] }, iconFiles: keyedFiles }); f.tokens._meta.sources.L.owns.icons = ['building-2', 'building-2', 'map-pin']; return withIcons({ Avatar: unsized }, f); })();
  const keyedOwn = ownIconOf(unsized, 'icon', keyedLib);
  ok('two icon sets of one name, drawn in place: the instance\'s own key\'s file at its one size, never the namesake\'s, no gap',
    !!keyedOwn.at && keyedOwn.at[0].file === 'building-2-kb2aaa-24.svg' && keyedOwn.at[0].stated === true && !unsaidOf(unsized, keyedLib).some((x) => x.kind === 'own-icon') && /h\("svg"/.test(toElement(unsized, 'avatar', { naming: ELEMENT, library: keyedLib })), JSON.stringify(keyedOwn));
  ok('…and two sizes with no Size given stay the no-Size gap', unsaidOf(unsized, sole({ 'building-2': [16, 24] })).some((x) => x.kind === 'own-icon' && /no Size it is given/.test(x.why)));
  const styled = withIcons({ Avatar: avatar }, real({ body: '<svg viewBox="0 0 1 1"><path style="fill:red" d="M0 0"/></svg>' }));
  ok('a stored file holding more than SVG elements the markup draws as they are (a style attribute) is the gap, never drawn in part',
    unsaidOf(avatar, styled).some((x) => x.kind === 'own-icon' && /holds more than SVG elements/.test(x.why)) && !/h\("svg"/.test(toElement(avatar, 'avatar', { naming: ELEMENT, library: styled })));
  ok('svgTree: an exported icon\'s elements and attributes, entities read; text, a foreign element, an unclosed tag or two roots refused',
    JSON.stringify(svgTree('<?xml version="1.0"?><!-- x --><svg a="1 &amp; 2"><g><path d="M0"/></g></svg>')) === '{"tag":"svg","attrs":[["a",{"lit":"1 & 2"}]],"children":[{"tag":"g","attrs":[],"children":[{"tag":"path","attrs":[["d",{"lit":"M0"}]],"children":[]}]}]}'
    && [svgTree('<svg>hi</svg>'), svgTree('<svg><text/></svg>'), svgTree('<svg><g></svg>'), svgTree('<svg/><svg/>'), svgTree('<svg><path onload="x()"/></svg>')].every((x) => x === null));
  // (review 2026-12-15: a stored file is never trusted)
  ok('…and a link outside the file, an attribute no markup takes or named twice, or a mismatched close refused; a fragment link kept',
    [svgTree('<svg><use href="javascript:alert(1)"/></svg>'), svgTree('<svg><use xlink:href="https://x.test/a.svg#i"/></svg>'), svgTree('<svg><path fill="url(https://x.test/p)"/></svg>'), svgTree('<svg><path 1="x"/></svg>'), svgTree('<svg><path d="M0" d="M1"/></svg>'), svgTree('<svg><g></path></svg>')].every((x) => x === null)
    && !!svgTree('<svg><defs><linearGradient id="g"/></defs><path fill="url(#g)"/><use href="#g"/></svg>'));
  const hidden = withIcons({ Avatar: avatar }, real({ framework: 'react', body: '<svg viewBox="0 0 1 1" aria-hidden="true"><path d="M0 0"/></svg>' })), hx = toReact(avatar, 'avatar', { naming: CLASS, library: hidden });
  ok('…a root with its own aria-hidden carries it once', (hx.match(/<svg [^>]*>/)[0].match(/aria-hidden/g) || []).length === 1, hx);
  const twice = real({ files: ['building-2-24.svg'] }); twice.tokens._meta.sources.L.owns.iconSizes = { 'building-2': [24] }; twice.tokens._meta.sources.M = { owns: { iconSizes: { 'building-2': [24] } } };
  ok('…and two sources recording one name at one size are one record, still drawn in place', !unsaidOf(unsized, withIcons({ Avatar: unsized }, twice)).some((x) => x.kind === 'own-icon'));
}

{ // a swapped-in drawing the library holds is drawn as a mark by name (swapOf), so what the design sets on the glyph
  // inside it is the mark's colour, the one thing a mark takes (swappedLook), never a part the mark does not draw
  const warn = { component: 'Warn', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', order: 0 }, 'box/glyph': { kind: 'graphic', parent: 'box', order: 0, background: 'C/icon' } }, variants: [] };
  const pic = { component: 'Pic', props: { glyph: { type: 'instance', figma: 'Glyph', swaps: ['mark'] } }, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Warn', order: 0 } }, variants: [] };
  const mainOf = (nm) => ({ Warn: warn, Pic: pic })[nm] || null;
  const mk = (bg, twin) => ({ root: { kind: 'container' }, pic: { kind: 'instance', parent: 'root', component: 'Pic', with: { Glyph: 'Warn' } }, 'pic/mark': { kind: 'instance', parent: 'pic', component: 'Warn', order: 0 }, 'pic/mark/box': { kind: 'container', parent: 'pic/mark', order: 0 }, 'pic/mark/box/glyph': { kind: 'graphic', parent: 'pic/mark/box', order: 0, background: bg },
    ...(twin && { 'pic/mark/box/other': { kind: 'graphic', parent: 'pic/mark/box', order: 1, background: bg } }) });
  const seen = new Set(), got = insideOf(mk('C/inverse'), 'pic', mainOf, { seen, library: { Warn: warn, Pic: pic } });
  ok('a glyph colour set inside a swapped-in drawing is the mark\'s colour, said once on it, and the layer is carried',
    /color: var\(--c-inverse\)/.test(((got.mark || {}).attrs || {}).style) && !(got.mark || {}).parts && seen.has('pic/mark/box/glyph'), JSON.stringify(got));
  ok('…and one the drawing already has is no override', !(insideOf(mk('C/icon'), 'pic', mainOf, { library: { Warn: warn, Pic: pic } }).mark || {}).attrs);
  // (2026-12-18: a drawing swapped into a 12 slot, its layers drawn at 12/16 and its glyph recoloured, given modes: the
  // sizes are the mark's box, the fill its colour, currentColor too, the modes its attributes; any other size a gap)
  const sized = { ...warn, anatomy: { root: { kind: 'container', width: 16, height: 16 }, box: { kind: 'container', parent: 'root', order: 0, width: 14, height: 14 }, 'box/glyph': { kind: 'graphic', parent: 'box', order: 0, width: 14, height: 14, background: 'C/icon' } } };
  const slot = { ...pic, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Warn', order: 0, width: 12, height: 12 } } };
  const lib2 = { Warn: sized, Pic: slot }, main2 = (nm) => lib2[nm] || null;
  const at12 = (side, bg, modes) => ({ root: { kind: 'container' }, pic: { kind: 'instance', parent: 'root', component: 'Pic', with: { Glyph: 'Warn' } }, 'pic/mark': { kind: 'instance', parent: 'pic', component: 'Warn', order: 0, width: 12, height: 12 }, 'pic/mark/box': { kind: 'container', parent: 'pic/mark', order: 0, width: side, height: side }, 'pic/mark/box/glyph': { kind: 'graphic', parent: 'pic/mark/box', order: 0, width: side, height: side, background: bg, ...(modes && { modes }) } });
  const scaledGot = insideOf(at12(10.5, 'C/inverse', { tone: 'danger' }), 'pic', main2, { library: lib2 });
  ok('a drawing drawn at its slot\'s box with its glyph recoloured and given modes: the colour and the modes on the mark, the sizes its box, no parts',
    ((scaledGot.mark || {}).attrs || {}).style === 'color: var(--c-inverse)' && scaledGot.mark.attrs['data-tone'] === 'danger' && !scaledGot.mark.parts, JSON.stringify(scaledGot));
  // (2026-12-20: a mode set on the glyph inside, said on the mark, lost its layer: from-code read it as the mark's own)
  ok('…and each mode said with the layer the design sets it on, its path in the drawing (data-modes-in)', new URLSearchParams(scaledGot.mark.attrs['data-modes-in'] || '').get('tone') === 'box/glyph', JSON.stringify(scaledGot));
  const keyword = insideOf(at12(10.5, 'currentColor'), 'pic', main2, { library: lib2 });
  ok('…a glyph filled with currentColor is the mark\'s color: currentColor, the colour around it', ((keyword.mark || {}).attrs || {}).style === 'color: currentColor', JSON.stringify(keyword));
  const resized = insideOf(at12(11, 'C/inverse'), 'pic', main2, { library: lib2 });
  ok('…and a size that is not the drawing\'s own at that box is no mark\'s to say: left as parts, a gap', !!(resized.mark || {}).parts && !/color:/.test(JSON.stringify((resized.mark || {}).attrs || {})), JSON.stringify(resized));
  // (review of 2026-12-18: a part sized one way alone, the other left the drawing's own, is not what the mark draws; a
  // box filling a slot padded by a token is not known, so no size there is the mark's)
  const oneWay = at12(10.5, 'C/inverse'); oneWay['pic/mark/box'].height = 14; oneWay['pic/mark/box/glyph'].height = 14;
  const oneGot = insideOf(oneWay, 'pic', main2, { library: lib2 });
  const padded = { ...slot, anatomy: { root: { kind: 'container', width: 12, height: 12, layout: { direction: 'row', padding: { start: 'Spacing/1', end: 'Spacing/1', top: 'Spacing/1', bottom: 'Spacing/1' } } }, mark: { kind: 'instance', parent: 'root', component: 'Warn', order: 0, width: 'fill', height: 'fill' } } };
  const lib3 = { Warn: sized, Pic: padded }, padAt = at12(3, 'C/inverse'); padAt['pic/mark'].width = 'fill'; padAt['pic/mark'].height = 'fill';
  const padGot = insideOf(padAt, 'pic', (nm) => lib3[nm] || null, { library: lib3 });
  ok('…nor a size stated one way alone, nor one at a box a token padding leaves unknown', !!(oneGot.mark || {}).parts && !!(padGot.mark || {}).parts, JSON.stringify([oneGot, padGot]));
  // (2026-12-19: those parts on a mark set nothing, a mark having no parts: the drawing itself drawn in the mark's place,
  // so what the design sets inside it is on the parts it draws)
  ok('…and where the mark cannot say it, the drawing is drawn in its place, its parts set on it', [resized, oneGot, padGot].every((x) => (x.mark || {}).render === sized), JSON.stringify([resized, oneGot, padGot]));
  ok('…never where the mark says it all', !scaledGot.mark.render && !keyword.mark.render);
}

{ // (2026-12-23: inside a component the library holds, an icon it does not hold was drawn as a mark with nothing said, and
  // one given other props there than its main's lost them: each said as unsaidOf says this component's own, or on the mark)
  const kept = { component: 'Kept', folder: 'kept', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const cell = { component: 'Cell', folder: 'cell', props: {}, anatomy: { root: { kind: 'container' }, own: { kind: 'instance', parent: 'root', order: 0, component: 'Kept' }, far: { kind: 'instance', parent: 'root', order: 1, component: 'Moon', key: 'k-moon' }, same: { kind: 'instance', parent: 'root', order: 2, component: 'Glyph', key: 'k-glyph', with: { Size: '16', Tone: 'Soft' } } }, variants: [] };
  const host = (o = {}) => ({ component: 'Host', folder: 'host', props: {}, variants: [], anatomy: { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', component: 'Cell' },
    'cell/own': { kind: 'instance', parent: 'cell', order: 0, component: 'Kept' }, 'cell/far': { kind: 'instance', parent: 'cell', order: 1, component: 'Moon', key: 'k-moon' }, 'cell/same': { kind: 'instance', parent: 'cell', order: 2, component: 'Glyph', key: 'k-glyph', with: { Size: '16', Tone: 'Soft' } }, ...o } });
  const of = (o) => { const h = host(o), library = { Kept: kept, Cell: cell, Host: h }; return { un: unsaidIn(h, { library }).filter((u) => u.kind === 'unread-library'), el: toElement(h, 'host', { naming: ELEMENT, library }) }; };
  const star = { kind: 'instance', component: 'Star', key: 'k-star' };
  for (const [what, o, at] of [['in place of a component it does', { 'cell/own': { ...star, parent: 'cell', order: 0 } }, 'cell/own'], ['in place of another it does not', { 'cell/far': { ...star, parent: 'cell', order: 1 } }, 'cell/far'], ['added there', { 'cell/more': { ...star, parent: 'cell', order: 3 } }, 'cell/more']]) {
    const { un, el } = of(o);
    ok(`an icon the library does not hold, inside a component it holds, ${what}: its mark is said unread-library, once, in the file too`,
      un.length === 1 && un[0].at === at && /Star, a component no library the project reads holds/.test(un[0].why) && el.includes(un[0].why) && /"data-icon": "Star"/.test(el), JSON.stringify([un, el]));
  }
  { const h = host({ 'cell/own': { ...star, parent: 'cell', order: 0 } }), un = unsaidIn(h, { library: { Kept: kept, Cell: cell, Host: h, [ICONS]: { names: new Map([['Star', 'star']]), named: new Map(), keyed: new Map(), sizes: new Map(), files: new Set() } } }).filter((u) => u.at === 'cell/own');
    ok('…one the project\'s own icon page holds is said own-icon there, never another library\'s', un.length === 1 && un[0].kind === 'own-icon' && /the project's own icon/.test(un[0].why), JSON.stringify(un)); }
  ok('…and one the held component draws itself is its own file\'s to say, never this one\'s', !of().un.length, JSON.stringify(of().un));
  const given = (w, m = cell) => insideOf(host({ 'cell/same': { kind: 'instance', parent: 'cell', order: 2, component: 'Glyph', key: 'k-glyph', ...(w && { with: w }) } }).anatomy, 'cell', (n) => ({ Kept: kept, Cell: m })[n] || null).same;
  ok('an icon given other props there than its main\'s says them on its mark (data-with), whole, as the mark of a part says its own',
    isDeepStrictEqual(given({ Size: '24', Tone: 'Soft' }), { attrs: { 'data-with': '{"Size":"24","Tone":"Soft"}' } }) && of({ 'cell/same': { kind: 'instance', parent: 'cell', order: 2, component: 'Glyph', key: 'k-glyph', with: { Size: '24', Tone: 'Soft' } } }).el.includes(JSON.stringify('{"Size":"24","Tone":"Soft"}')), JSON.stringify(given({ Size: '24', Tone: 'Soft' })));
  ok('…the same props in another order are no override; none given takes the mark\'s away', given({ Tone: 'Soft', Size: '16' }) === undefined && isDeepStrictEqual(given(null), { attrs: { 'data-with': null } }), JSON.stringify([given({ Tone: 'Soft', Size: '16' }), given(null)]));
  // (a wrapper's glyph, named by a prop of its own: a slot holding the wrapper keeps it a mark, its data-icon the glyph
  // and its data-with the rest; drawn open, its data-with says every prop, as a frame drawn open does)
  const wrap = { ...cell, anatomy: { ...cell.anatomy, same: { ...cell.anatomy.same, with: { Size: '16', Icon: 'Sun' } }, 'same/sun': { kind: 'instance', parent: 'same', component: 'Sun' } } }, shut = { ...wrap, props: { pick: { type: 'slot', figma: 'Pick', slots: ['same'] } } };
  const both = { Size: '24', Icon: 'Rain' }, one = { Size: '16', Icon: 'Rain' };
  ok('…a wrapper given another glyph and another size says the glyph as its icon and the size as its prop; the glyph alone, the icon alone; one drawn open, every prop',
    isDeepStrictEqual(given(both, shut), { attrs: { 'data-icon': 'Rain', 'data-with': '{"Size":"24"}' } }) && isDeepStrictEqual(given(one, shut), { attrs: { 'data-icon': 'Rain' } }) && given(both, wrap).attrs['data-with'] === JSON.stringify(both), JSON.stringify([given(both, shut), given(one, shut), given(both, wrap)]));
}

/* ── a text's words and a boolean's parts, on the element drawn ── */
{ globalThis.document = { createElement: tinyElement, createElementNS: (_, tag) => tinyElement(tag) };
  const find = (root, f) => { if (f(root)) return root; for (const k of root.kids || []) if (typeof k !== 'string') { const x = find(k, f); if (x) return x; } return null; };
  const note = { contract: 1, component: 'Note', folder: 'note', variants: [{ when: { hint: false }, remove: ['hint'] }], props: { label: { type: 'string', default: 'Saved', figma: 'Label', sets: ['label'] }, hint: { type: 'boolean', default: true, figma: 'Hint', shows: ['hint'] } },
    anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', order: 0, content: '{label}' }, unit: { kind: 'text', parent: 'root', order: 1, content: 'of 5 < 6 & "more"' }, hint: { kind: 'text', parent: 'root', order: 2, content: 'Hint' } } };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'words-'));
  try {
    fs.mkdirSync(path.join(tmp, 'note')); fs.writeFileSync(path.join(tmp, 'dom.js'), DOM); fs.writeFileSync(path.join(tmp, 'note', 'note.js'), toElement(note, 'note', { naming: ELEMENT, library: {} }));
    const { renderNote } = await import(path.join(tmp, 'note', 'note.js')), words = (props, id) => { const x = find(renderNote(props), (y) => y.attrs && y.attrs['data-part'] === id); return x && x.textContent; };
    // covers to-code: characters
    ok('a text the design writes is drawn word for word, whatever the props', words({}, 'unit') === 'of 5 < 6 & "more"' && words({ label: 'Sent' }, 'unit') === 'of 5 < 6 & "more"', String(words({}, 'unit')));
    // covers to-code: text-prop
    ok('a text a prop gives its words draws the prop\'s, its default where none is passed', words({ label: 'Sent' }, 'label') === 'Sent' && words({}, 'label') === 'Saved', JSON.stringify([words({ label: 'Sent' }, 'label'), words({}, 'label')]));
    // covers to-code: boolean-visibility
    ok('a part a boolean shows is drawn at true, its default, and is gone at false', words({}, 'hint') === 'Hint' && words({ hint: true }, 'hint') === 'Hint' && words({ hint: false }, 'hint') === null && words({ hint: false }, 'label') === 'Saved', JSON.stringify([words({}, 'hint'), words({ hint: false }, 'hint')]));
  } finally { delete globalThis.document; fs.rmSync(tmp, { recursive: true, force: true }); }
}

// library settings that cannot be followed end the CLI at 2, a line each and no stack, as to-code ends (projects.cjs
// holdStateValues)
{
  const { spawnSync } = await import('node:child_process');
  const root = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'to-markup-states-')); // projects-path: the run's own root
  try {
    const repo = path.join(root, 'sample'), home = path.join(repo, 'figma-design-system');
    fs.mkdirSync(path.join(home, 'snapshot', 'components'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: '~', project: 'sample', framework: 'react', paths: { components: 'figma-design-system/snapshot/components', index: 'index.json' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    fs.writeFileSync(path.join(repo, 'index.json'), JSON.stringify({ components: {} }));
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# Sample\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { LIB1: { name: 'Sample', variants: { pseudoClasses: { Hover: ':hoverr', Press: 'active' } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'LIB1', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('./to-markup.mjs', import.meta.url)), '--project', 'sample'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
    ok('a pointer state ruled to a word that is no pseudo-class ends the markup CLI at 2, a line each', r.status === 2 && r.stderr === 'to-markup: audit-settings variants.pseudoClasses: Hover: ":hoverr" is not one pseudo-class CSS has and that takes no argument (":active")\nto-markup: audit-settings variants.pseudoClasses: Press: "active" is not one pseudo-class CSS has and that takes no argument (":active")\n', JSON.stringify([r.status, r.stderr]));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
console.log(`${n} passed`);
