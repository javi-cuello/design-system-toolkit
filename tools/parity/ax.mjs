/*
 * tools/parity/ax.mjs — the accessibility leg: what assistive technology is told about a rendered component, and what
 * the keyboard reaches, judged first against the specs and then against what the knowledge base says its kind is. Part
 * of the design-to-code parity engine (README.md here); parity's run reads it at each render, from-code at each
 * combination it reads.
 *
 *   readAx(tab, scope)      Chrome's accessibility tree under the element `scope` selects (CDP Accessibility.getFullAXTree):
 *                           [{ path, role, name, text, states, focusable }] in tree order, text leaves and generic boxes
 *                           left out; `path` is the element's place under the scope (tag:nth-of-type steps), `text` the
 *                           words it shows, `states` what the tree says of disabled, checked, pressed, expanded, selected
 *   tabOrder(tab, scope)    Tab pressed from the scope until focus leaves it: { stops: [{ path, dom, hidden }] in the order
 *                           reached, `dom` its place in the scope's document order; ahead: [{ path, tabindex }] each
 *                           positive tabindex under it, which no walk from here meets }
 *   axeAt(tab, scope)       axe-core (tools/ui-check/axe.mjs, vendored and pinned) on the scope: its WCAG 2.2 A and AA
 *                           rules and `tabindex`: `axe` its violations and `incomplete` what it could not decide, each
 *                           [{ id, paths }]; and, from axe's own copy of WAI-ARIA, each role that lives inside a
 *                           composite widget (its required context a composite role)
 *   a11yRead(tab, scope)    all three, as one answer: { nodes, tab, ahead, axe, incomplete, composite, widgets } or { unread: why }
 *   kindRow(name, kinds)    the project's Component kinds row for a component, or null
 *   kindOf(name, blocks)    the knowledge base's component kind a component is (its name as a slug, a page's file name), or null
 *   judge(read, block, combo, aside)  the rows: [{ rule, path, detail, fact }]; `block` the kind's, or null where the
 *                           knowledge base has none (then only the spec's rules run); `combo` the combination's props;
 *                           what is judged elsewhere pushed to `aside`, said beside the rows (an item whose context
 *                           the component neither renders nor owns, a kind that takes no node)
 *   splitRows(rows)         { blocking, look }: what fails a run, and what axe could not decide, reported apart
 *
 * The spec's rules run on every component. axe's, each a row `axe:<id>`, with the knowledge-base fact it bears on
 * where there is one (AXE_FACTS, a citation table: the rule is axe's, the fact id the page's). And three axe cannot see,
 * since it neither presses keys nor knows the combination drawn:
 *
 *   unreachable  a focusable widget Tab never reaches (a native radio group's      keyboard-access-and-modified-clicks.1
 *                radios one stop)
 *   stops        a composite widget's items taking more than one tab stop          composite-widgets-and-roving-tabindex.1
 *   state        a combination that says a state no node exposes, where a node's   aria-the-first-rule-and-when-it-is.6
 *                role takes that state (aria-query, tools/ui-check/vendor/aria-roles.json)
 *   required     an explicit role lacking a property aria-query requires, where     aria-the-first-rule-and-when-it-is.8
 *                axe did not say so (option and treeitem accept aria-selected or
 *                aria-checked: aria-exceptions.json, §D 19; a native form control's
 *                state is implicit, HTML-AAM, so it is not asked)
 *
 * The kind's rules run where the knowledge base has a page of the component's name (its kb-facts block,
 * tools/shared/kb-facts.mjs componentBlocks, guidance on what a kind is, never a list here):
 *
 *   role         the scope's first interactive node in a role the kind has none of aria-the-first-rule-and-when-it-is.8
 *   missing      none of the roles the page's parts take in the tree               aria-the-first-rule-and-when-it-is.8
 *
 * Not measured, and said so by the caller (§D 15): the kind's rules where the knowledge base has no page of the name;
 * a scope that rendered nothing. Keyboard behaviour past Tab (arrows, Escape) is not driven here.
 */
import { componentBlocks, ariaRoles, slugOf, kindRow, kindOf } from '../shared/kb-facts.mjs';
import { AXE_SOURCE, AXE_VERSION, TAGS, axeScoped } from '../ui-check/axe.mjs';
import { VOID } from '../shared/web-names.mjs';
import { settled } from './hosts.mjs';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const VOCAB = createRequire(import.meta.url)('../shared/kb-facts-vocab.json');

const FACT = 'code-a11y.';
export const RULES = {
  role: `${FACT}aria-the-first-rule-and-when-it-is.8`,
  missing: `${FACT}aria-the-first-rule-and-when-it-is.8`,
  state: `${FACT}aria-the-first-rule-and-when-it-is.6`,
  unreachable: `${FACT}keyboard-access-and-modified-clicks.1`,
  stops: `${FACT}composite-widgets-and-roving-tabindex.1`,
  required: `${FACT}aria-the-first-rule-and-when-it-is.8`,
};
/* Where a later spec allows more than aria-query's ARIA 1.2 (§D 19 standing exceptions, each with its sources). */
const EXCEPTIONS = JSON.parse(fs.readFileSync(new URL('./aria-exceptions.json', import.meta.url), 'utf8')).exceptions;
export const requiredOf = (role, roles = ariaRoles().roles) => {
  const r = roles[role];
  if (!r) return [];
  const ex = EXCEPTIONS.find((e) => e.roles.includes(role));
  return r.requiredProps.map((p) => (ex && ex.anyOf.includes(p) ? ex.anyOf : [p]));
};
/* axe's rules by the knowledge-base fact each bears on (a citation: which rule tests which fact is read off axe's rule
   descriptions, https://dequeuniversity.com/rules/axe/, at the version vendor/package.json pins). A rule not listed is a row with no fact. */
export const AXE_FACTS = {
  [`${FACT}accessible-names-and-descriptions.1`]: ['button-name', 'link-name', 'label', 'select-name', 'input-button-name', 'image-alt', 'svg-img-alt', 'aria-command-name', 'aria-input-field-name', 'aria-toggle-field-name', 'aria-progressbar-name', 'aria-meter-name', 'aria-tooltip-name', 'role-img-alt'],
  [`${FACT}accessible-names-and-descriptions.2`]: ['label-content-name-mismatch'],
  [`${FACT}hidden-content.2`]: ['aria-hidden-focus'],
  // (a fact of the design page's, the rendered target held to it: WCAG 2.5.8)
  ['design-a11y.target-size.1']: ['target-size'],
  [`${FACT}keyboard-access-and-modified-clicks.2`]: ['tabindex'],
  [`${FACT}aria-the-first-rule-and-when-it-is.8`]: ['aria-required-attr', 'aria-required-children', 'aria-required-parent', 'aria-roles', 'aria-allowed-attr', 'aria-valid-attr-value', 'aria-allowed-role'],
};
const factOfAxe = (id) => (Object.entries(AXE_FACTS).find(([, ids]) => ids.includes(id)) || [''])[0];
/* The states the tree reports, each the WAI-ARIA attribute of its name (held to the vocabulary at load;
   https://www.w3.org/TR/wai-aria-1.2/#state_prop_def). */
export const STATES = ['disabled', 'checked', 'pressed', 'expanded', 'selected'];
for (const s of STATES) if (!VOCAB.aria.includes(`aria-${s}`)) throw new Error(`ax.mjs: aria-${s} is not in kb-facts-vocab.json`);
/* Chrome's names for its own nodes, which no ARIA role is: text and the document (Chrome's AXRole list). */
const OWN = new Set(['StaticText', 'InlineTextBox', 'RootWebArea', 'LineBreak', 'generic', 'none', 'presentation']);
/* Chrome reports the ARIA role img as "image"; every other ARIA role under its own name. */
const ROLE_OF = { image: 'img' };

/* In the page: the element's place under `scope`, by tag and nth-of-type; null outside it. */
export function pathIn(el, scope) {
  // (the composed parent: across an open shadow root to its host, so a control inside a component's shadow is the scope's)
  const up = (n) => n.parentElement || (n.parentNode && n.parentNode.host) || null;
  let under = false;
  for (let n = el; n; n = up(n)) if (n === scope) { under = true; break; }
  if (!el || !scope || !under) return null;
  const steps = [];
  for (let n = el; n && n !== scope; n = up(n)) {
    let i = 1;
    for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
    steps.unshift(`${n.tagName.toLowerCase()}:nth-of-type(${i})`);
  }
  return steps.join(' > ') || ':scope';
}

const stateOf = (v) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : v);

export async function readAx(tab, scope) {
  const { result } = await tab.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(scope)})` });
  if (!result || !result.objectId) return { unread: `${scope} matched no element` };
  // (the scope's whole DOM subtree by backend id: an element with no box of its own, display: contents, a custom
  // element's host, has no node in the tree, and what is under it is still the scope's)
  const { node } = await tab.send('DOM.describeNode', { objectId: result.objectId, depth: -1, pierce: true });
  const inside = new Set();
  const take = (d) => { inside.add(d.backendNodeId); for (const c of [...(d.children || []), ...(d.shadowRoots || [])]) take(c); };
  take(node);
  const { nodes } = await tab.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const out = [];
  // in tree order from the document's root, each node of the scope's subtree
  const walk = (n) => {
    if (!n) return;
    const role = n.role && n.role.value;
    if (!n.ignored && inside.has(n.backendDOMNodeId) && !OWN.has(role)) out.push(n);
    for (const c of n.childIds || []) walk(byId.get(c));
  };
  walk(nodes.find((n) => !n.parentId));
  const read = [];
  for (const n of out) {
    const props = Object.fromEntries((n.properties || []).map((p) => [p.name, p.value && p.value.value]));
    const { object } = await tab.send('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId });
    const r = await tab.send('Runtime.callFunctionOn', { objectId: object.objectId, returnByValue: true, arguments: [{ objectId: result.objectId }],
      functionDeclaration: `function (scope) { const pathIn = ${pathIn}; return { path: pathIn(this, scope), text: (this.innerText || '').replace(/\\s+/g, ' ').trim(),
        group: this.type === 'radio' && this.name ? 'radio:' + this.name + ':' + (this.form ? pathIn(this.form, document.body) : '') : null,
        proxied: (() => { if (!(this.getAttribute && /^-\\d+$/.test((this.getAttribute('tabindex') || '').trim()))) return false; const b = this.getBoundingClientRect(), cs = getComputedStyle(this); return b.width <= 1 || b.height <= 1 || cs.opacity === '0' || cs.visibility === 'hidden' || cs.clipPath === 'inset(50%)' || /rect\\(0/.test(cs.clip); })(),
        aria: this.hasAttribute && this.hasAttribute('role') && !/^(INPUT|SELECT|OPTION|TEXTAREA)$/.test(this.tagName) ? [...this.attributes].map((a) => a.name).filter((a) => a.startsWith('aria-')) : null }; }` });
    const { path, text, group, aria, proxied } = r.result.value || {};
    const states = Object.fromEntries(STATES.filter((s) => s in props).map((s) => [s, stateOf(props[s])]));
    read.push({ path, role: ROLE_OF[n.role.value] || n.role.value, name: (n.name && n.name.value) || '', text: text || '', states, focusable: props.focusable === true, ...(group && { group }), ...(aria && { aria }), ...(proxied && { proxied }) });
  }
  return { nodes: read };
}

/* In the page: the element focus is on, its place under the scope (null outside it), its place in the scope's document
   order and whether the tree hides it; `end` where focus left the page, `again` where it came round to one already met. */
function activeIn(scopeSel, pathSrc) {
  const pathIn = new Function(`return ${pathSrc}`)();
  let a = document.activeElement;
  while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
  const seen = window.__axSeen || (window.__axSeen = new WeakSet());
  if (!a || a === document.body || a === document.documentElement) return { end: true };
  if (seen.has(a)) return { again: true };
  seen.add(a);
  const scope = document.querySelector(scopeSel);
  // (in the light DOM, the element itself or the outermost host whose shadow holds it)
  let light = a;
  while (light.getRootNode() !== document && light.getRootNode().host) light = light.getRootNode().host;
  const path = scope && a !== scope ? pathIn(a, scope) : null;
  // (one before the scope is passed on the way in, from an ancestor the walk started at; one after it ends the walk)
  if (!scope || path === null) return scope && (scope.compareDocumentPosition(light) & Node.DOCUMENT_POSITION_PRECEDING) ? { before: true } : { out: true };
  const hidden = (() => { for (let n = a; n; n = n.parentElement || (n.parentNode && n.parentNode.host)) if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') return true; return false; })();
  return { path, dom: [...scope.querySelectorAll('*')].indexOf(light), hidden };
}

/* Tab pressed from the scope itself (or its nearest ancestor with a box), held focused for the walk (tabindex -1 while it lasts, put back after), until
   focus leaves the scope: a page of many components is walked through this one's alone. An element under the scope
   with a positive tabindex comes before every other in the page's order, so it is never met from here: it is read
   from the DOM instead, `ahead`. */
export async function tabOrder(tab, scope) {
  const key = (type) => tab.send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
  const start = await tab.evaluate(`((sel, pathSrc) => {
    const pathIn = new Function('return ' + pathSrc)();
    const scope = document.querySelector(sel); if (!scope) return null;
    window.__axSeen = new WeakSet();
    // (the scope itself a tab stop, an input mapped as the root: the walk starts on it, so it is met before the first press)
    const own = scope.tabIndex >= 0 && !scope.disabled && scope.getClientRects().length > 0 && !scope.closest('[inert]') ? { path: ':scope', dom: -1, hidden: !!scope.closest('[aria-hidden="true"]') } : null;
    // (a scope with no box, display: contents, takes no focus: its nearest ancestor with one is held instead)
    let at = scope;
    while (at && at !== document.body && at.getClientRects().length === 0) at = at.parentElement;
    // (a page of many fragments: radios of one name outside a form are one document-wide group, so a checked one in another
    // fragment would keep this scope's radios out of the Tab order; those outside are renamed for the walk, put back after)
    const names = new Set([...scope.querySelectorAll('input[type=radio][name]')].map((r) => r.name + '\0' + (r.form ? 1 : 0)));
    const was = window.__axRadio = new WeakMap();
    for (const r of document.querySelectorAll('input[type=radio][name]')) if (!scope.contains(r) && !r.form && names.has(r.name + '\0' + 0)) { was.set(r, r.name); r.name = '__ax_' + r.name; }
    window.__axAt = at; window.__axHad = at.getAttribute('tabindex');
    at.setAttribute('tabindex', '-1'); at.focus({ preventScroll: true });
    const ahead = [...scope.querySelectorAll('[tabindex]')].filter((e) => e.tabIndex > 0).map((e) => ({ path: pathIn(e, scope), tabindex: e.tabIndex }));
    return { max: scope.querySelectorAll('*').length + 2, ahead, own };
  })(${JSON.stringify(scope)}, ${JSON.stringify(String(pathIn))})`);
  if (!start) return { stops: [], ahead: [] };
  const stops = start.own ? [start.own] : [];
  // (the page is let draw, two frames, before the first press and after each, before the landing is read: a pointer state
  // forced for the read, or a style that taking focus changed, takes effect at the next rendering update, and Chrome blurs
  // a focused control that update hides. A Tab pressed or read before it met such a control in one read and not in the
  // next: the one stop of a tooltip's button was in one combination's list or its neighbour's, run to run, 2026-12-18.
  // Then what the update set moving, a focus style's transition, is run to its end (hosts.mjs settled). A page that
  // draws no frame, a tab in the background, is no answer: the walk stops and says so, at settled's own cap, 3 s)
  const drawn = async () => {
    const came = await tab.evaluate('(async () => { document.documentElement.getBoundingClientRect(); return Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), new Promise((r) => setTimeout(() => r(false), 3000))]); })()');
    if (!came) throw new Error('the page drew no frame in 3 s, so where Tab lands was not read');
    await settled(tab, 'where Tab lands');
  };
  try {
    await drawn();
    // (one already met ends the walk only twice running: Tab in an open menu closes it and hands focus back to its
    // trigger, and the next press goes on past it; a trap that cycles meets only met ones, 2026-12-09: a sidebar's
    // open menus left every control after the trigger "never reached")
    for (let i = 0, again = 0; i < Math.min(400, start.max); i++) {
      await key('keyDown'); await key('keyUp');
      await drawn();
      const a = await tab.evaluate(`(${activeIn})(${JSON.stringify(scope)}, ${JSON.stringify(String(pathIn))})`);
      if (a.again) { if (++again >= 2) break; continue; }
      again = 0;
      if (a.end || a.out) break;
      if (a.before) continue;
      stops.push({ path: a.path, dom: a.dom, hidden: a.hidden });
    }
  } finally {
    // the scope's tabindex as it was, and focus let go, so what is read after is read as rendered
    await tab.evaluate(`(() => { const s = window.__axAt; if (s) { if (window.__axHad == null) s.removeAttribute('tabindex'); else s.setAttribute('tabindex', window.__axHad); }
      if (window.__axRadio) for (const r of document.querySelectorAll('input[type=radio][name]')) if (window.__axRadio.has(r)) r.name = window.__axRadio.get(r);
      delete window.__axRadio; delete window.__axAt; delete window.__axHad; delete window.__axSeen; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); return true; })()`);
  }
  return { stops, ahead: start.ahead };
}

/* axe on the scope, its targets turned to paths under it; and the roles whose required context is a composite
   widget, by axe's own copy of WAI-ARIA (axe.utils.getStandards): its items are arrow-moved, one tab stop. axe is put
   in the page once and left there (a global no style reads). */
export async function axeAt(tab, scope) {
  if (!await tab.evaluate('!!window.axe')) await tab.evaluate(`${AXE_SOURCE}\n;true`);
  return tab.evaluate(`(async (sel, tags, pathSrc) => {
    const pathIn = new Function('return ' + pathSrc)(), scope = document.querySelector(sel);
    const found = await (${axeScoped})(sel, tags, ['tabindex']);
    // (the element axe itself holds, never its selector asked of the page again: one inside a shadow root is a list of
    // selectors, which joined as one matched the host)
    const at = (t) => pathIn(t.element, scope) || t.said;
    const roles = axe.utils.getStandards().ariaRoles;
    const paths = (list) => list.map((v) => ({ id: v.id, paths: v.targets.map(at) }));
    return { axe: paths(found.violations), incomplete: paths(found.incomplete),
      // (a composite role is one typed so or descending from one, a listbox through select: WAI-ARIA's superclass chain)
      composite: (() => { const isComposite = (r, seen = new Set()) => !!roles[r] && !seen.has(r) && (r === 'composite' || roles[r].type === 'composite' || (roles[r].superclassRole || []).some((x) => isComposite(x, seen.add(r))));
        return Object.keys(roles).filter((r) => (roles[r].requiredContext || []).some((c) => isComposite(c))).sort(); })(),
      // (and the widget roles, those a user operates: a heading or a dialog focused by script, tabindex -1, is no tab stop owed)
      widgets: Object.keys(roles).filter((r) => roles[r].type === 'widget' || roles[r].type === 'composite').sort() };
  })(${JSON.stringify(scope)}, ${JSON.stringify(TAGS)}, ${JSON.stringify(String(pathIn))})`);
}

/* All three reads as one answer, what a reading keeps (its source and axe's version the question's text).
   A read that fails, axe rejecting or the page not answering, is this combination's alone: `{ unread: reason }`. */
export async function a11yRead(tab, scope) {
  try {
    await tab.send('Accessibility.enable');
    const ax = await readAx(tab, scope);
    if (ax.unread) return ax;
    const a = await axeAt(tab, scope);
    const t = await tabOrder(tab, scope);
    return { nodes: ax.nodes, tab: t.stops, ahead: t.ahead, ...a };
  } catch (e) {
    return { unread: `the accessibility read failed: ${String((e && e.message) || e).split('\n')[0]}` };
  }
}
/* The read's question, for the read cache: axe's version and the rules it is asked (TAGS, by value) and the reader's source. */
export const a11ySource = (tags = TAGS) => [`axe ${AXE_VERSION}`, JSON.stringify(tags), pathIn, readAx, activeIn, tabOrder, settled, axeAt, axeScoped, a11yRead].map(String).join('\0');
export const A11Y_SOURCE = a11ySource();

/* The kind a component is: kb-facts.mjs owns it (slugOf, kindOf), read here and by the descriptions skill's sections.mjs. */
export { slugOf, kindRow, kindOf };
let BLOCKS = null;
/* The knowledge base's blocks from the toolkit this file is in, read once. */
export const blocks = () => BLOCKS || (BLOCKS = componentBlocks(new URL('../..', import.meta.url).pathname));

const said = (v) => String(v).toLowerCase();

/* The states a combination says: a boolean prop of a state's name set true, or any prop at a value of that name
   (State=Disabled). */
export function statesSaid(combo = {}) {
  const out = new Set();
  for (const [k, v] of Object.entries(combo)) for (const s of STATES) if ((said(k) === s && said(v) === 'true') || said(v) === s) out.add(s);
  return [...out];
}

/* axe's rules whose finding is a node's place among its ancestors: an item's required context, a list item's list. */
const CONTEXT_RULES = ['aria-required-parent', 'listitem', 'dlitem'];
/* HTML's void elements have no children (HTML, *Void elements*), so a node under one in a path is in its user-agent
   shadow root: the browser's own parts of a native control, a date input's day, month and year. */
const voidHost = (p) => { const s = (p || '').split(' > '), i = s.findIndex((x, k) => k < s.length - 1 && VOID.has(x.split(':')[0])); return i < 0 ? null : s.slice(0, i + 1).join(' > '); };

/* The rows a read breaks: the spec's always, its kind's where `block` is the knowledge base's. What is judged elsewhere
   goes to `aside` ([{ rule, path, why, detail }]) where the caller passes one, said beside the rows, never as one; `why`
   is `context` (an item whose required context the component neither renders nor owns, judged in its container's
   render) or `no-node` (a kind whose own part takes no node in the tree, rendering none). */
export function judge(read, block, combo = {}, aside = null) {
  const rows = [];
  const row = (rule, path, detail, fact = RULES[rule]) => rows.push({ rule, path, detail, fact });
  const apart = (rule, path, why, detail) => { if (aside) aside.push({ rule, path, why, detail }); };
  const nodes = read.nodes || [];
  const ROLES = ariaRoles().roles;
  const kindRoles = new Set(((block && block.parts) || []).map((p) => p.role).filter(Boolean));
  // (a node with an ancestor in the tree inside the scope: the scope's root node, or one whose path is above it; generic
  // boxes are not in the tree, as axe passes over them when it looks for a context)
  const contextIn = (p) => !!p && p !== ':scope' && nodes.some((n) => n.path && n.path !== p && (n.path === ':scope' || p.startsWith(`${n.path} > `)));
  // (an item with no context inside the component: where the kind's own parts take its context role, the component owns
  // that context and failed to render it, a row; where they take none, the context is its container's, said aside; with
  // no kind to say which, unmeasured, which needs a look and never fails a run)
  const outside = (p, role, rule, detail, fact) => {
    if (contextIn(p)) return false;
    const ctx = (ROLES[role] || {}).context || [];
    if (!block) { row('unmeasured', p, `${detail}: no ancestor inside the component takes its context (${ctx.join(', ') || 'none in WAI-ARIA'}), and no knowledge-base kind says whether the component owns one`, fact); return true; }
    if (ctx.some((c) => kindRoles.has(c))) return false;
    apart(rule, p, 'context', `${detail}: its context (${ctx.join(', ') || 'none in WAI-ARIA'}) is none of the ${block.kind}'s own parts, judged in its container's render`);
    return true;
  };
  const roleAt = (p) => (nodes.find((n) => n.path === p) || {}).role;
  // the spec's: axe's rules, then Tab and the combination's states
  // (colour contrast of an inactive component is exempt, WCAG 2.2 SC 1.4.3: "Text or images of text that are part of an
  // inactive user interface component ... have no contrast requirement". axe skips only a natively disabled element, so
  // one drawn disabled (aria-disabled, or a combination the design names disabled) shows rows the criterion does not ask
  // for: a node of the tree exposing disabled at or above the path, or a combination saying disabled. A combination
  // saying it with no node exposing it is the state row below, so a component not disabled at all is not excused here.
  // The knowledge base's fact: design-a11y.colour-independence-and-contrast.9)
  const inactive = (p) => statesSaid(combo).includes('disabled') || nodes.some((n) => n.states.disabled === true && n.path && (n.path === ':scope' || n.path === p || (p || '').startsWith(`${n.path} > `)));
  for (const v of read.axe || []) for (const p of v.paths) {
    if (v.id === 'color-contrast' && inactive(p)) continue;
    if (CONTEXT_RULES.includes(v.id) && outside(p, roleAt(p), `axe:${v.id}`, `axe-core ${v.id}`, factOfAxe(v.id))) continue;
    row(`axe:${v.id}`, p, `axe-core ${v.id}`, factOfAxe(v.id));
  }
  // (what axe could not decide is unmeasured, §D 15: a row, never a pass; splitRows keeps it from failing a run)
  for (const v of read.incomplete || []) for (const p of v.paths) row('unmeasured', p, `axe-core ${v.id} could not decide`, factOfAxe(v.id));
  // (held only where a node present is in a role that takes the state, by aria-query: a checkbox drawn "Selected" is
  // checked, which the word does not say, so no selected is asked of it)
  const takes = (n, s) => !!ROLES[n.role] && [...ROLES[n.role].requiredProps, ...ROLES[n.role].props].includes(`aria-${s}`);
  for (const s of statesSaid(combo)) if (nodes.some((n) => takes(n, s)) && !nodes.some((n) => n.states[s] === true)) row('state', null, `the combination is ${s}, and no node says so`);
  // (an explicit role lacking a property aria-query requires of it, read off the element's own attributes, the
  // exceptions' any-of honoured; where axe's aria-required-attr already said so, its row stands alone)
  const axeSaid = new Set((read.axe || []).filter((v) => v.id === 'aria-required-attr').flatMap((v) => v.paths));
  for (const n of nodes) if (n.aria && !axeSaid.has(n.path)) for (const any of requiredOf(n.role, ROLES))
    if (!any.some((p) => n.aria.includes(p))) row('required', n.path, `a ${n.role} with none of ${any.join(', ')}, which WAI-ARIA requires of it`);
  const stops = read.tab || [];
  // (one with a positive tabindex is axe's tabindex row, not again unreachable)
  const reached = new Set([...stops, ...(read.ahead || [])].map((s) => s.path));
  const composite = new Set(read.composite || []), widgets = new Set(read.widgets || []);
  // (a native radio group is one stop, HTML's: its radios are reached where one of them is)
  const groupReached = new Set(nodes.filter((n) => n.group && reached.has(n.path)).map((n) => n.group));
  for (const n of nodes) if (n.group && groupReached.has(n.group)) reached.add(n.path);
  // (a native control's own parts, in its user-agent shadow root, are reached where the control is: focus stays on it)
  for (const n of nodes) { const h = voidHost(n.path); if (h && reached.has(h)) reached.add(n.path); }
  const byRole = new Map(), ctxOf = new Map();
  // (a control its author took out of the order, tabindex -1, and hid from sight is a proxy's: a file input a visible
  // Upload button opens is reached through that button, 2026-12-09; one in sight with tabindex -1 is still owed a stop)
  for (const n of nodes.filter((x) => x.focusable && !x.proxied && x.states.disabled !== true && widgets.has(x.role))) {
    // (a composite widget's item with no context inside the scope, a tab rendered alone: its roving tabindex is its
    // container's to give, judged in the container's render)
    if (composite.has(n.role) && !contextIn(n.path) && (reached.has(n.path) || outside(n.path, n.role, 'unreachable', `a focusable ${n.role} Tab never reaches`, RULES.unreachable))) continue;
    // (a composite widget's items are grouped by the container that is their context, whatever their roles: a menu's
    // choices (menuitemradio) and its actions (menuitem) are one tab stop, 2026-12-09: a menu's actions read never reached)
    const ctx = composite.has(n.role) ? nodes.filter((m) => m.path && m.path !== n.path && n.path.startsWith(`${m.path} > `) && ((ROLES[n.role] || {}).context || []).includes(m.role)).pop() : null;
    const key = ctx ? `${n.role}@${ctx.path}` : n.role;
    if (ctx) ctxOf.set(key, ctx.path);
    (byRole.get(key) || byRole.set(key, []).get(key)).push(n);
  }
  // (the container's items of any role, reached as one)
  const reachedIn = (cp) => [...byRole].some(([k, ns]) => ctxOf.get(k) === cp && ns.some((x) => reached.has(x.path)));
  for (const [key, ns] of byRole) {
    const role = ns[0].role;
    const hit = ns.filter((n) => reached.has(n.path));
    // (a composite widget's items are one stop: one of them reached is all of them reachable)
    // (or the widget holding them is the stop, its items reached through it: aria-activedescendant)
    const through = composite.has(role) && ns.some((n) => [...reached].some((p) => p && n.path.startsWith(`${p} > `)));
    const together = ctxOf.has(key) && reachedIn(ctxOf.get(key));
    if (composite.has(role) ? !hit.length && !through && !together : hit.length < ns.length) for (const n of composite.has(role) ? [ns[0]] : ns.filter((x) => !reached.has(x.path))) row('unreachable', n.path, `a focusable ${role} Tab never reaches`);
    if (composite.has(role) && hit.length > 1) row('stops', hit[1].path, `${hit.length} ${role}s each a tab stop, where arrows move between them`);
  }
  if (!block) return rows;
  // the kind's
  const parts = block.parts || [];
  const roles = new Set(parts.map((p) => p.role).filter(Boolean));
  // (a part whose only focus is `script` is a place its key moves focus to, a toast's region on F8, not a control: taken
  // for one it hid a wrong role inside it; a dialog's or a feed's keys work from inside it, and it answers for what it holds)
  const keyedRoles = new Set(parts.filter((p) => p.role && p.keys.length && p.focus.join() !== 'script').map((p) => p.role));
  const interactive = nodes.filter((n) => (n.focusable && widgets.has(n.role)) || keyedRoles.has(n.role) || n.states.disabled === true);
  if (interactive.length && !roles.has(interactive[0].role)) row('role', interactive[0].path, `a ${interactive[0].role}, where the knowledge base's ${block.kind} is ${[...roles].join(' or ')}`);
  // (the page's parts are the forms a kind takes, not all required at once: tabs as buttons or as links, a clear button
  // beside a text input: one of its roles present is enough)
  // (where the kind's own part takes no node in the tree, a generic box or one hidden from it, the kind may render as no
  // node at all: a badge is a box, a spinner a hidden picture beside the page's status, so none present is no finding)
  const self = parts.find((p) => p.part === block.kind), silent = !!self && (self.role === 'generic' || (self.aria || []).includes('aria-hidden=true'));
  if (roles.size && !nodes.some((n) => roles.has(n.role))) {
    // (only where it rendered no node at all: a spinner whose picture is neither hidden nor named shows one, a row)
    if (silent && !nodes.length) apart('missing', null, 'no-node', `none of ${[...roles].join(', ')}, and none owed: the knowledge base's ${block.kind} takes no node of its own in the tree`);
    else row('missing', null, `none of ${[...roles].join(', ')}: the knowledge base's ${block.kind} is one of them`);
  }
  return rows;
}

/* A read's rows split by whether they fail a run: what axe could not decide (`unmeasured`) is reported apart as
   needing a look and never fails it (the person's ruling 2026-12-08, design-code-parity gates.md); every other row does. */
export const splitRows = (rows) => ({ blocking: rows.filter((r) => r.rule !== 'unmeasured'), look: rows.filter((r) => r.rule === 'unmeasured') });

/* One line for a row, as parity and eval print it. */
export const rowLine = (r) => `${r.rule.padEnd(11)} ${r.path ? `${r.path}: ` : ''}${r.detail}${r.fact ? ` (${r.fact})` : ''}`;
