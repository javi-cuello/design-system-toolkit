#!/usr/bin/env node
/* Milestone 1 (README.md): the tool makes React and a web component of cases/go-button/start and draws it into the
   project's scratch file; every answer of expected.json is then held exactly against three readings: the Figma layer's
   field, React's computed value and the web component's, each tie against its variable or custom property (the round trip's plan: values are compared, not pictures).
   First line "m1 button: N of 3 legs hold"; exit 0 all hold, 1 not, 2 could not run. Written by the test's hand.
   `readings` is exported: m2-button.mjs's mark 2b judges the same readings, so the two never read differently; `accessFaults`
   is exported for test-judge.mjs's plants of a button coded as a plain box (the plan's rule against a box that only looks right).
   How each field is read is README.md's (The facts, How a fact is read). */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { NAMES, loadCase, tool, toolThere, scratch, scratchStart, firstLine, onSignal, ROOT, TOOL, STANDIN } from './case.mjs';
import { judge, verdict, ALIGN, cssAlign, sameWord, figmaMode } from './judge.mjs';
import { figmaRoute } from '../../shared/figma-route.mjs';
import { running, statusOf, figmaExec } from '../../figma-audit/services.mjs';
import { cloudExec, oneLine } from '../../shared/cloud-draw.mjs';
import { PACKAGES, need } from './outside.mjs';
import { pathShape, TAKES } from './m2-button.mjs';
import { launch, newPage, attach, navigate, forceState, releaseStates, media, call } from '../../shared/cdp.mjs';

/* One leg's outcome: { name, reading, ties } to judge, or { name, fails } or { name, unchecked } with why. */
const fail = (name, why) => ({ name, fails: why });
const unchecked = (name, why) => ({ name, unchecked: why });

/* The web component's parts as a person finds them (REFERENCE.md, The parts in the browser), read into the answers' keys.
   A tie is seen by moving its custom property: the field that follows it moves too. Runs in the page. */
function readParts(wording, keys, ties, icon, ALIGN, points, cssAlignSource, rootSource) {
  const deep = (root, test) => { for (const el of root.querySelectorAll('*')) { if (test(el)) return el; if (el.shadowRoot) { const f = deep(el.shadowRoot, test); if (f) return f; } } return null; };
  const A = new Function(`return (${rootSource})`)()();
  if (!A) return { unread: 'no root element on the page' };
  const B = deep(A.getRootNode() === document ? A : A.getRootNode(), (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === wording));
  const C = deep(A, (e) => e.localName === 'svg') || (A.shadowRoot && deep(A.shadowRoot, (e) => e.localName === 'svg'));
  const hex = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); if (a === 0) return 'none'; return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}${a < 1 ? Math.round(a * 255).toString(16).padStart(2, '0') : ''}`; };
  const px = (s) => (s === 'normal' ? s : parseFloat(s));
  /* A.align by the test's own mapping (judge.mjs ALIGN), "<horizontal>, <vertical>", a column's places swapped; the
     parts' places are the second witness: the label's and caret's joint box sits where each word says, or it is named */
  const alignOf = (a) => {
    const vertical = ALIGN.column.css.includes(a.flexDirection);
    /* Each part's main-axis margins as computed values (Typed OM keeps 'auto'; getComputedStyle gives px), and its grow. */
    const [ms, me] = vertical ? ['margin-top', 'margin-bottom'] : ['margin-left', 'margin-right'];
    const said = (el, p) => { const v = el.computedStyleMap ? el.computedStyleMap().get(p) : null; return v ? String(v) : getComputedStyle(el).getPropertyValue(p); };
    const parts = [...A.children].filter((k) => getComputedStyle(k).display !== 'none').map((k) => ({ marginStart: said(k, ms), marginEnd: said(k, me), grow: getComputedStyle(k).flexGrow }));
    const [h, v] = new Function(`return (${cssAlignSource})`)()(ALIGN, { flexDirection: a.flexDirection, justifyContent: a.justifyContent, alignItems: a.alignItems, parts }).split(', ');
    const r = A.getBoundingClientRect(), n = (p) => parseFloat(a[p]) || 0;
    const box = { left: r.left + n('borderLeftWidth') + n('paddingLeft'), right: r.right - n('borderRightWidth') - n('paddingRight'), top: r.top + n('borderTopWidth') + n('paddingTop'), bottom: r.bottom - n('borderBottomWidth') - n('paddingBottom') };
    const kids = [B, C].filter((k) => k && k !== A && k.getBoundingClientRect().width > 0).map((k) => k.getBoundingClientRect());
    if (!kids.length) return `${h}, ${v}`;
    const u = { left: Math.min(...kids.map((k) => k.left)), right: Math.max(...kids.map((k) => k.right)), top: Math.min(...kids.map((k) => k.top)), bottom: Math.max(...kids.map((k) => k.bottom)) };
    const at = (word, lo, hi, ulo, uhi, each) => word === 'start' ? Math.abs(ulo - lo) <= 0.5 : word === 'end' ? Math.abs(uhi - hi) <= 0.5 : word === 'center' ? Math.abs((ulo + uhi) / 2 - (lo + hi) / 2) <= 0.5 : word === 'stretch' ? each.every((k) => Math.abs(k - (hi - lo)) <= 0.5) : true;
    const wrong = [!at(h, box.left, box.right, u.left, u.right, kids.map((k) => k.width)) && `not ${h} across`, !at(v, box.top, box.bottom, u.top, u.bottom, kids.map((k) => k.height)) && `not ${v} down`].filter(Boolean);
    return wrong.length ? `${h}, ${v} (the parts' places say ${wrong.join(' and ')})` : `${h}, ${v}`;
  };
  /* A.width: "hug" when the root is as wide as its content at max-content, "fill" when as wide as its container's
     content box, else its px. Each is measured by setting the width, reading, and restoring the width it had. */
  const widthOf = () => {
    const w = A.getBoundingClientRect().width, was = [A.style.getPropertyValue('width'), A.style.getPropertyPriority('width')];
    A.style.setProperty('width', 'max-content', 'important');
    const hug = A.getBoundingClientRect().width;
    if (was[0]) A.style.setProperty('width', was[0], was[1]); else A.style.removeProperty('width');
    if (Math.abs(w - hug) <= 0.5) return 'hug';
    const box = A.parentElement || A.getRootNode().host, s = box && getComputedStyle(box);
    if (s && Math.abs(w - (box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight))) <= 0.5) return 'fill';
    return w;
  };
  const read = () => {
    const a = A && getComputedStyle(A), b = B && getComputedStyle(B), c = C && getComputedStyle(C), p = C && C.querySelector('path');
    const v = {};
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const w = px(a[`border-${side}-width`]);
      v[`A.line.${side}.width`] = w; v[`A.line.${side}.style`] = w === 0 ? 'solid' : a[`border-${side}-style`]; v[`A.line.${side}.colour`] = w === 0 ? 'none' : hex(a[`border-${side}-color`]);
    }
    Object.assign(v, {
      'A.ground': hex(a.backgroundColor), 'A.corner.tl': px(a.borderTopLeftRadius), 'A.corner.tr': px(a.borderTopRightRadius), 'A.corner.br': px(a.borderBottomRightRadius), 'A.corner.bl': px(a.borderBottomLeftRadius),
      'A.pad.top': px(a.paddingTop), 'A.pad.bottom': px(a.paddingBottom), 'A.pad.left': px(a.paddingLeft), 'A.pad.right': px(a.paddingRight), 'A.gap': px(a.columnGap),
      'A.width': widthOf(), 'A.height': A.getBoundingClientRect().height, 'A.align': alignOf(a), 'A.opacity': +a.opacity, 'A.shadow': a.boxShadow,
      'A.ring.width': a.outlineStyle === 'none' ? 0 : px(a.outlineWidth), 'A.ring.offset': px(a.outlineOffset), 'A.ring.colour': hex(a.outlineColor),
    });
    if (b) Object.assign(v, { 'B.words': B.textContent.trim(), 'B.face': b.fontFamily.split(',')[0].replace(/["']/g, '').trim(), 'B.weight': +b.fontWeight, 'B.size': px(b.fontSize), 'B.lineHeight': px(b.lineHeight), 'B.letterSpacing': px(b.letterSpacing), 'B.colour': hex(b.color), 'B.case': b.textTransform, 'B.underline': b.textDecorationLine });
    v['C.placed'] = !!C; v['C.shown'] = !!C && c.display !== 'none' && c.visibility !== 'hidden';
    /* A hidden caret has no box: its size is its own computed width, as every other caret value is its computed style. */
    if (C) Object.assign(v, { 'C.shape': p && p.getAttribute('d'), 'C.size': c.display === 'none' ? px(c.width) : C.getBoundingClientRect().width, 'C.fill': hex(getComputedStyle(p || C).fill), 'C.stroke': hex(getComputedStyle(p || C).stroke), 'C.strokeWidth': px(getComputedStyle(p || C).strokeWidth), 'C.side': B && (B.compareDocumentPosition(C) & Node.DOCUMENT_POSITION_FOLLOWING || C.getBoundingClientRect().left >= B.getBoundingClientRect().right) ? 'after' : 'before' });
    return v;
  };
  const base = read(), res = {};
  if (icon && base['C.placed']) base['C.icon'] = icon;
  for (const k of keys) res[k] = k in base ? { value: base[k] } : { unread: k === 'C.icon' ? 'the made code imports no one module for the caret, so no resolved import links it' : `no ${k[0] === 'B' ? 'label' : k[0] === 'C' ? 'caret' : 'root'} element to read` };
  /* Each made custom property moved alone to a value no token has, where it is declared for each part (the nearest
     scope: the part or its nearest ancestor, across shadow roots, whose inline style or a rule matching it declares it;
     else the document's root). A field follows it only when it becomes exactly that value; a token that points at
     another has both moved, one after the other (points). The declarations are read only to say why a red is red. */
  const rules = [];
  const sheetsOf = (root) => [...(root.styleSheets || []), ...(root.adoptedStyleSheets || [])];
  const walk = (list, root) => { for (const r of list) { if (r.selectorText !== undefined) rules.push({ r, root }); if (r.cssRules) walk(r.cssRules, root); } };
  const roots = new Set([document]);
  for (const p of [A, B, C]) for (let n = p; n; n = n.parentNode || n.host) if (n.nodeType === 11) roots.add(n);
  for (const root of roots) for (const sh of sheetsOf(root)) { try { walk(sh.cssRules, root); } catch { /* a sheet from another origin cannot be read */ } }
  const declares = (n, prop) => (n.style && n.style.getPropertyValue(prop)) || rules.some(({ r, root }) => r.style.getPropertyValue(prop) && ((root === n.getRootNode() && (() => { try { return n.matches(r.selectorText); } catch { return false; } })()) || (root === n.shadowRoot && r.selectorText.includes(':host'))));
  const scope = (part, prop) => { for (let n = part; n; n = n.parentNode || n.host) if (n.nodeType === 1 && declares(n, prop)) return n; return document.documentElement; };
  const declared = (part) => rules.filter(({ r, root }) => root === part.getRootNode() && (() => { try { return part.matches(r.selectorText); } catch { return false; } })()).map(({ r }) => r.cssText).join(' ').slice(0, 200);
  const partOf = { A, B, C };
  const props = [...new Set(Object.values(ties))];
  const follows = {};
  props.forEach((prop, i) => {
    const colour = /^(#|rgb|hsl|oklch|lab|color\()/.test(getComputedStyle(A).getPropertyValue(prop).trim());
    const unique = colour ? `#${(0x0a1b2c + i * 0x010203).toString(16).padStart(6, '0')}` : `${31.25 + i}px`;
    const want = colour ? unique : 31.25 + i;
    const at = new Set([A, B, C].filter(Boolean).map((p) => scope(p, prop)));
    const was = [...at].map((n) => [n, n.style.getPropertyValue(prop)]);
    for (const n of at) n.style.setProperty(prop, unique);
    const moved = read();
    for (const k of keys) if (res[k] && 'value' in res[k] && JSON.stringify(moved[k]) !== JSON.stringify(base[k])) {
      if (moved[k] === want) (follows[k] ||= []).push(prop);
      else res[k].declared = `moves with ${prop} but to ${JSON.stringify(moved[k])}, not ${unique}; ${declared(partOf[k[0]] || A)}`;
    }
    for (const [n, v] of was) if (v) n.style.setProperty(prop, v); else n.style.removeProperty(prop);
  });
  for (const [k, list] of Object.entries(follows)) {
    const own = list.find((p) => !list.includes(points[p]) || points[p] === undefined) ?? list[0];
    res[k].tie = own;
    const also = list.filter((p) => p !== own && points[own] !== p && points[p] !== own);
    if (also.length) res[k].also = also;
    delete res[k].declared;
  }
  for (const k of keys) if (res[k] && 'value' in res[k] && !res[k].tie && !res[k].declared && partOf[k[0]]) res[k].declared = declared(partOf[k[0]]) || 'no rule matches the part';
  return res;
}

/* The component's root part, whatever its element: the first element the component renders in the page's form, a
   custom element's own root taken from its shadow root or its children (REFERENCE.md, The parts in the browser). No
   element name is assumed, so a card, an input or a dialog is found as a button is. Runs in the page. */
function rootOf() {
  // an element that draws no box of its own (a style, a script, a slot) is passed over: asked of the page, not of a list
  const skip = (e) => ['none', 'contents'].includes(getComputedStyle(e).display);
  const first = (n) => [...n.children].find((e) => !skip(e));
  let r = first(document.querySelector('form') || document.body);
  while (r && r.localName.includes('-')) r = (r.shadowRoot && first(r.shadowRoot)) || first(r);
  return r || null;
}

/* The root as assistive tech finds it, the test's own reading (README.md, Milestone 1): from the DOM, the root's
   element, type and disabled state and whether an aria-hidden="true" on the placed part (`placed`, its element by the
   facts) or an ancestor inside the root hides it; from Chrome's accessibility tree, the root's own node (CDP
   Accessibility.getPartialAXTree on the root), its role, spoken name and disabled state, how many shown nodes share its
   role, and whether any image or graphic is exposed. Runs in the page, then in node. */
function readAccessDom(rootSource, placed) {
  const deep = (root, test) => { for (const el of root.querySelectorAll('*')) { if (test(el)) return el; if (el.shadowRoot) { const f = deep(el.shadowRoot, test); if (f) return f; } } return null; };
  const A = new Function(`return (${rootSource})`)()();
  if (!A) return { unread: 'no root element on the page' };
  const C = placed ? deep(A, (e) => e.localName === placed) || (A.shadowRoot && deep(A.shadowRoot, (e) => e.localName === placed)) : null;
  let hidden = false;
  for (let n = C; n && n !== A; n = n.parentNode || n.host) if (n.nodeType === 1 && n.getAttribute('aria-hidden') === 'true') hidden = true;
  return { element: A.localName, type: A.type ?? null, disabled: A.matches(':disabled'), caret: !!C, caretHidden: C ? hidden : null };
}
async function readAccess(tab, placed) {
  const dom = await call(tab, readAccessDom, rootOf.toString(), placed);
  if (dom.unread) return dom;
  await tab.send('Accessibility.enable');
  const { result } = await tab.send('Runtime.evaluate', { expression: `(${rootOf})()` });
  const own = (await tab.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false })).nodes[0];
  const { nodes } = await tab.send('Accessibility.getFullAXTree');
  const shown = nodes.filter((n) => !n.ignored);
  const role = own?.ignored ? 'none' : own?.role?.value ?? null;
  return {
    ...dom, role, sameRole: shown.filter((n) => n.role?.value === role).length, name: own?.name?.value ?? null,
    axDisabled: !!own?.properties?.find((p) => p.name === 'disabled')?.value?.value,
    graphics: shown.filter((n) => NAMES.imageRoles.names.includes(n.role?.value)).length,
  };
}
/* What the facts say the root is to assistive tech, for any component: its element (its part fact), its role (its role
   fact), the option its spoken name comes from (its spoken fact), the option a disabled state comes from (the state
   named disabled, its `from`), and each placed part whose placed component's root carries aria-hidden="true", with its
   element and the option values that hide it (a look of display none on it). */
export function accessFacts(kase) {
  const comp = kase.expected.component;
  const own = (kind, part) => kase.facts.find((f) => f.kind === kind && f.component === comp && (part === undefined || f.part === part));
  const placedFact = kase.facts.find((f) => f.kind === 'placed' && f.component === comp);
  const inner = placedFact?.value?.component;
  const hides = inner && kase.facts.some((f) => f.kind === 'attribute' && f.component === inner && f.part === 'root' && f.name === 'aria-hidden' && f.value === 'true');
  return {
    element: own('part', 'root')?.value?.element, role: own('role', 'root')?.value?.is, spoken: own('spoken', 'root')?.value?.prop,
    off: kase.facts.find((f) => f.kind === 'state' && f.component === comp && f.name === 'disabled')?.value?.from,
    placed: hides ? { element: kase.facts.find((f) => f.kind === 'part' && f.component === inner && f.part === 'root')?.value?.element, hiddenWhen: kase.facts.find((f) => f.kind === 'look' && f.component === comp && f.part === placedFact.part && f.css === 'display' && f.value === 'none' && f.when?.prop)?.when.prop } : null,
  };
}
/* Each case's access reading held against accessFacts and the case: the root's element, the type (expected.json's
   type), the root's own role and one shown node of it, its spoken name the case's value of the spoken option, disabled
   as the case's value of the disabled state's option in both readings, and a shown placed part hidden from assistive
   tech when its root carries aria-hidden="true" in the facts. No option is read by a name the facts do not give. */
export function accessFaults(kase, access, leg) {
  const { element, role, spoken, off, placed } = accessFacts(kase);
  const shownIn = (c) => placed && !(placed.hiddenWhen && Object.entries(placed.hiddenWhen).every(([k, v]) => c.props[k] === v));
  const faults = [];
  for (const c of kase.expected.cases) {
    const r = access?.[c.name], at = `${c.name} · access`;
    if (!r) { faults.push(`${at}: missing, the ${leg} gave no reading of the root's element, type, name or disabled state`); continue; }
    if (r.unread) { faults.push(`${at}: ${r.unread}`); continue; }
    if (element && r.element !== element) faults.push(`${at}: element ${r.element} where the facts say ${element}`);
    if (kase.expected.type && r.type !== kase.expected.type) faults.push(`${at}: type ${r.type} where the answer is ${kase.expected.type}`);
    if (role && r.role !== role) faults.push(`${at}: the root's role is ${r.role} where the facts say ${role}`);
    if (role && role !== 'none' && r.sameRole !== 1) faults.push(`${at}: ${r.sameRole} ${role} nodes in the accessibility tree, not 1`);
    if (spoken && !sameWord(r.name, c.props[spoken])) faults.push(`${at}: spoken name ${JSON.stringify(r.name)} where the answer is ${JSON.stringify(c.props[spoken])}`);
    if (off && (r.disabled !== !!c.props[off] || r.axDisabled !== !!c.props[off])) faults.push(`${at}: disabled ${r.disabled} in the DOM and ${r.axDisabled} in the accessibility tree where the case says ${!!c.props[off]}`);
    if (shownIn(c) && r.caret && (!r.caretHidden || r.graphics)) faults.push(`${at}: the placed ${placed.element} is not hidden from assistive tech (aria-hidden ${r.caretHidden ? 'set' : 'not set'}, ${r.graphics} graphic(s) exposed)`);
  }
  return faults;
}

/* The token file switches dark (README.md, How a fact is read): `data-mode` on any element, the nearest counting, and
   the system setting only when the page chose nothing. Each mode is read in more than one run, and every run must agree:
   [system, data-mode on the form, data-mode on the document's root]. */
const RUNS = {
  light: [['light', null, null], ['dark', 'light', 'dark']],
  dark: [['dark', null, null], ['light', 'dark', null]],
};
/* Token paths that point at another token, as custom properties: { prop: the pointed prop } (start/tokens). */
function pointsOf(kase, ties) {
  const points = {}, dir = path.join(kase.start, 'tokens');
  const walk = (o, at) => { for (const [k, v] of Object.entries(o)) { if (k.startsWith('$')) continue; const p = at ? `${at}.${k}` : k; if (v && typeof v === 'object' && '$value' in v) { const m = /^\{(.+)\}$/.exec(String(v.$value)); if (m && ties[p] && ties[m[1]]) points[ties[p]] = ties[m[1]]; } else if (v && typeof v === 'object') walk(v, p); } };
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.tokens.json'))) walk(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), '');
  return points;
}
/* Each case's page loaded and read in each mode, in each of that mode's runs. `page(c)` gives { html, after(tab) }; the states are forced on the root rootOf finds. */
async function readPages(kase, page, ties, icon) {
  const points = pointsOf(kase, ties);
  const browser = await launch().catch((e) => e);
  if (browser instanceof Error) return { why: `the browser did not start: ${browser.message}`, unchecked: true };
  onSignal(() => { browser.close(); }); /* its kill is sent at once, before close() first waits */
  const reading = {}, access = {};
  try {
    const tab = await attach(await newPage(browser.endpoint));
    const keys = [...new Set(kase.expected.cases.flatMap((c) => Object.values(c.values).flatMap((m) => Object.keys(m))))];
    for (const c of kase.expected.cases) {
      reading[c.name] = {};
      const p = page(c);
      await navigate(tab, 'http://round-trip.test/m1.html', { html: p.html });
      if (p.after) await p.after(tab);
      await releaseStates(tab);
      /* The root rootOf finds is marked, so a state is forced on it by no element name (light DOM only: forceState's
         selector does not pierce a shadow root). */
      await call(tab, (src) => { const r = new Function(`return (${src})`)()(); if (r) r.setAttribute('data-round-trip-root', ''); }, rootOf.toString());
      access[c.name] = await readAccess(tab, accessFacts(kase).placed?.element);
      for (const mode of Object.keys(c.values)) {
        const pseudo = { hover: 'hover', press: 'active', focus: 'focus-visible' }[c.state];
        for (const [system, near, far] of RUNS[mode]) {
          await media(tab, { 'prefers-color-scheme': system });
          await call(tab, (n, f) => { const form = document.querySelector('form') || document.body; for (const [el, v] of [[form, n], [document.documentElement, f]]) if (v) el.setAttribute('data-mode', v); else el.removeAttribute('data-mode'); }, near, far);
          if (pseudo) await forceState(tab, [{ selector: '[data-round-trip-root]', pseudo }]); else await releaseStates(tab);
          const got = await call(tab, readParts, c.props.wording, keys, ties, icon, ALIGN, points, cssAlign.toString(), rootOf.toString());
          /* A page with no root reads as each key unread, never as a key of its own. */
          const r = got.unread ? Object.fromEntries(keys.map((k) => [k, { unread: got.unread }])) : got;
          const run = `system ${system}${near ? `, data-mode="${near}" on the form` : ''}${far ? ` inside data-mode="${far}"` : ''}`;
          if (!reading[c.name][mode]) { reading[c.name][mode] = r; continue; }
          for (const [k, v] of Object.entries(r)) { const was = reading[c.name][mode][k]; if (was && 'value' in was && JSON.stringify(v.value) !== JSON.stringify(was.value)) was.value = `${JSON.stringify(was.value)}, but ${JSON.stringify(v.value)} under ${run}`; }
        }
      }
    }
  } catch (e) { await browser.close(); return { why: `the browser run broke: ${e.message}` }; }
  await browser.close();
  return { reading, access };
}
const leg = (name, r, ties) => (r.why ? (r.unchecked ? unchecked(name, r.why) : fail(name, r.why)) : { name, reading: r.reading, access: r.access, ties });
const sheets = (made, dir) => (made.css || []).map((f) => `<style>${fs.readFileSync(path.join(dir, f), 'utf8')}</style>`).join('');

async function webComponentLeg(kase, made, dir) {
  const wc = made.components?.find((c) => c.contract === kase.expected.component)?.wc;
  if (!wc) return fail('web component', `made.json names no web component for ${kase.expected.component}`);
  const mod = inlined(path.join(dir, wc.file));
  const page = (c) => {
    const attrs = Object.entries(c.props).map(([k, v]) => { const p = wc.props?.[k]; if (!p?.attribute) return ''; return v === true ? ` ${p.attribute}` : v === false ? '' : ` ${p.attribute}="${v}"`; }).join('');
    const text = Object.entries(c.props).find(([k]) => wc.props?.[k]?.text)?.[1] ?? '';
    return {
      html: `<!DOCTYPE html><html><head>${sheets(made, dir)}</head><body><form><${wc.tag}${attrs}>${text}</${wc.tag}></form><script type="module">${mod}</script></body></html>`,
      /* The states are forced on the root rootOf finds inside the tag, and the elements around it (REFERENCE.md, The parts
         in the browser); forced on the tag alone, the root never matched its own state. A root inside a shadow root is
         out of the selector's reach. */
      after: async (tab) => { for (const [k, v] of Object.entries(c.props)) if (wc.props?.[k]?.property) await call(tab, (tag, p, val) => { document.querySelector(tag)[p] = val; }, wc.tag, wc.props[k].property, v); },
    };
  };
  return leg('web component', await readPages(kase, page, made.tokens || {}, iconImport(path.join(dir, wc.file), dir)), made.tokens || {});
}

/* A module with each relative import it makes, and theirs, put inline as a data: URL, so the page, which serves only
   itself, loads the made module whole; the relative import iconImport reads is taken from the file as made. */
function inlined(file, seen = []) {
  if (seen.includes(file)) throw new Error(`${path.basename(file)} imports itself in a loop`);
  return fs.readFileSync(file, 'utf8').replace(/(\bimport\s+(?:[^'"]*?\s+from\s+)?|\bimport\s*\(\s*)(['"])(\.[^'"]+)\2/g, (all, head, q, spec) => {
    const at = path.resolve(path.dirname(file), spec), ext = ['.js', '.mjs'];
    const found = [at, ...ext.map((e) => at + e), ...ext.map((e) => path.join(at, 'index' + e))].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
    if (!found) throw new Error(`${path.basename(file)} imports ${spec}, which is not there`);
    return `${head}${q}data:text/javascript;base64,${Buffer.from(inlined(found, [...seen, file])).toString('base64')}${q}`;
  });
}

/* The .tsx compiled with TypeScript to CommonJS and run with a require that resolves from tools/round-trip/; a relative
   .tsx or .ts is compiled the same way, a relative .css is kept for the page. */
function loadTsx(file, need, ts, css, seen = new Map()) {
  if (seen.has(file)) return seen.get(file).exports;
  const src = fs.readFileSync(file, 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  seen.set(file, module);
  const req = (id) => {
    if (!id.startsWith('.')) return need(id);
    const at = path.resolve(path.dirname(file), id);
    if (at.endsWith('.css')) { css.push(fs.readFileSync(at, 'utf8')); return {}; }
    const found = [at, `${at}.tsx`, `${at}.ts`, path.join(at, 'index.tsx')].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
    if (!found) throw new Error(`${path.basename(file)} imports ${id}, which is not there`);
    return loadTsx(found, need, ts, css, seen);
  };
  new Function('require', 'module', 'exports', js)(req, module, module.exports);
  return module.exports;
}

/* The placed icon as code links it: the one relative module the made file imports that is not a stylesheet, resolved
   from the made file to a file, and given as its path from the made folder without its extension (icons.json's import).
   A tag or a name that looks alike links nothing. */
function iconImport(file, out) {
  const specs = [...fs.readFileSync(file, 'utf8').matchAll(/import\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)].map((m) => m[1]).filter((x) => !x.endsWith('.css'));
  if (specs.length !== 1) return undefined;
  const at = path.resolve(path.dirname(file), specs[0]), ext = ['.tsx', '.ts', '.js', '.mjs'];
  const found = [at, ...ext.map((e) => at + e), ...ext.map((e) => path.join(at, 'index' + e))].find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
  return found ? { import: path.relative(out, found).replace(/(\/index)?\.(tsx|ts|js|mjs)$/, '') } : undefined;
}

async function reactLeg(kase, made, dir) {
  const r = made.components?.find((c) => c.contract === kase.expected.component)?.react;
  if (!r) return fail('react', `made.json names no React component for ${kase.expected.component}`);
  for (const m of Object.values(PACKAGES)) { try { need.resolve(m); } catch { return unchecked('react', 'React not installed'); } }
  /* React's production build prints no warnings, so a run under it could not hear them. */
  if (process.env.NODE_ENV === 'production') return unchecked('react', 'NODE_ENV is production, where React prints no warnings');
  const ts = need(PACKAGES.typescript), React = need(PACKAGES.react), server = need(PACKAGES['react-dom']);
  const file = path.join(dir, r.file), css = [];
  /* React warns through console.error (an invalid DOM property, a missing key): each one while the made code loads or
     renders is kept, and fails the leg, named. */
  const warnings = [];
  const hearing = (f) => {
    const own = console.error;
    console.error = (...a) => { warnings.push(a.map((x, i) => (i === 0 ? String(x) : typeof x === 'string' ? x : JSON.stringify(x))).reduce((m, x) => (m.includes('%s') ? m.replace('%s', x) : `${m} ${x}`))); };
    try { return f(); } finally { console.error = own; }
  };
  let Comp;
  try { Comp = hearing(() => loadTsx(file, need, ts, css))[r.export]; } catch (e) { return fail('react', `${r.file} did not load: ${e.message}`); }
  if (!Comp) return fail('react', `${r.file} exports no ${r.export}`);
  const page = (c) => {
    const props = {}; let children;
    for (const [k, v] of Object.entries(c.props)) { const p = r.props?.[k]; if (p === 'children') children = v; else if (p) props[p] = v; }
    const markup = hearing(() => server.renderToString(React.createElement(Comp, props, children)));
    return { html: `<!DOCTYPE html><html><head>${sheets(made, dir)}${css.map((x) => `<style>${x}</style>`).join('')}</head><body><form>${markup}</form></body></html>` };
  };
  const read = await readPages(kase, page, made.tokens || {}, iconImport(file, dir));
  if (warnings.length) return fail('react', `React warned while rendering: ${[...new Set(warnings)].map((w) => w.split('\n')[0]).join('; ')}`);
  return leg('react', read, made.tokens || {});
}

/* The Plugin API fields the drawn sets are read by (REFERENCE.md, The facts of the known button, How a fact is read),
   each by its own name as https://developers.figma.com/docs/plugins/api/node-properties/ spells it; a node's bound variables, modes, its main component's set and its children beside them. */
const FIELDS = ['fills', 'strokes', 'strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'dashPattern',
  'topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'itemSpacing',
  'layoutMode', 'primaryAxisAlignItems', 'counterAxisAlignItems', 'layoutSizingHorizontal', 'layoutSizingVertical', 'width', 'height', 'opacity', 'effects',
  'characters', 'fontName', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textCase', 'textDecoration', 'vectorPaths'];
/* The read, as plugin code: each set drawn.json names, its variants and their layers, with every variable a layer binds
   (aliases followed) and every collection a layer resolves a mode in. It reads and writes nothing else. */
const readCode = (sets) => `const SETS = ${JSON.stringify(sets)}, FIELDS = ${JSON.stringify(FIELDS)};
const ids = new Set(), colIds = new Set();
const plain = (v) => (typeof v === 'symbol' ? 'mixed' : v === undefined ? null : JSON.parse(JSON.stringify(v)));
const rgba = (c) => (c ? { r: c.r, g: c.g, b: c.b, a: c.a === undefined ? 1 : c.a } : null);
const tie = (b) => { if (b && b.id) { ids.add(b.id); return b.id; } return null; };
const paint = (p) => ({ type: p.type, visible: p.visible !== false, opacity: p.opacity === undefined ? 1 : p.opacity, color: rgba(p.color), bound: tie(p.boundVariables && p.boundVariables.color) });
const effect = (e) => ({ type: e.type, visible: e.visible !== false, color: rgba(e.color), offset: e.offset || null, radius: e.radius, spread: e.spread || 0, bound: tie(e.boundVariables && e.boundVariables.color) });
const nodeOf = async (n) => {
  const modes = n.resolvedVariableModes || {};
  for (const c of Object.keys(modes)) colIds.add(c);
  const fields = Object.fromEntries(FIELDS.filter((f) => f in n).map((f) => { const v = n[f]; return [f, Array.isArray(v) && (f === 'fills' || f === 'strokes') ? v.map(paint) : Array.isArray(v) && f === 'effects' ? v.map(effect) : plain(v)]; }));
  const bound = Object.fromEntries(Object.entries(n.boundVariables || {}).filter(([k]) => !['fills', 'strokes', 'effects'].includes(k)).map(([k, v]) => [k, tie(Array.isArray(v) ? v[0] : v)]).filter(([, id]) => id));
  const o = { id: n.id, type: n.type, visible: n.visible, at: n.absoluteTransform ? [n.absoluteTransform[0][2], n.absoluteTransform[1][2]] : null, fields, bound, refs: n.componentPropertyReferences || null, modes, explicit: n.explicitVariableModes || {}, children: [] };
  if (n.type === 'INSTANCE') { const m = await n.getMainComponentAsync(); o.main = m ? { id: m.id, name: m.name, set: m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent.id : null } : null; }
  if ('children' in n) for (const k of n.children) o.children.push(await nodeOf(k));
  return o;
};
const sets = [];
for (const s of SETS) {
  const n = await figma.getNodeByIdAsync(s.node);
  if (!n) { sets.push({ contract: s.contract, node: s.node, missing: true }); continue; }
  const lone = n.type === 'COMPONENT' && !(n.parent && n.parent.type === 'COMPONENT_SET');
  const variants = [];
  for (const k of n.type === 'COMPONENT_SET' ? n.children : [n]) variants.push({ variant: k.type === 'COMPONENT' && !lone ? k.variantProperties : null, node: await nodeOf(k) });
  sets.push({ contract: s.contract, node: s.node, type: n.type, name: n.name, properties: n.type === 'COMPONENT_SET' || lone ? plain(n.componentPropertyDefinitions) : {}, variants });
}
const variables = new Map(), collections = new Map(), want = [...ids];
while (want.length) {
  const id = want.pop();
  if (variables.has(id)) continue;
  const v = await figma.variables.getVariableByIdAsync(id);
  if (!v) { variables.set(id, null); continue; }
  for (const x of Object.values(v.valuesByMode)) if (x && x.type === 'VARIABLE_ALIAS') want.push(x.id);
  const values = Object.fromEntries(Object.entries(v.valuesByMode).map(([m, x]) => [m, x && x.type === 'VARIABLE_ALIAS' ? { alias: x.id } : plain(x)]));
  variables.set(id, { name: v.name, collection: v.variableCollectionId, values });
  colIds.add(v.variableCollectionId);
}
for (const id of colIds) { const c = await figma.variables.getVariableCollectionByIdAsync(id); collections.set(id, c ? { name: c.name, modes: Object.fromEntries(c.modes.map((m) => [m.modeId, m.name])), default: c.defaultModeId } : null); }
return { sets, variables: Object.fromEntries(variables), collections: Object.fromEntries(collections) };`;

/* The drawn sets read through the route figma-route.mjs chooses for a live read: the Desktop Bridge where a service holds
   the file and answers a trivial call, Figma's cloud where the bridge is unfit for a cause of its own. { answer } or
   { unchecked: why }. The cloud's carrier is told to keep nothing (cloud-draw.mjs, keep false), so neither route writes into
   the file; an answer too large for one call is then not checked, never kept. */
async function askFigma(file, code) {
  let svc = null, health;
  try {
    const all = running().filter((x) => x.port && x.data && !x.test);
    const held = await Promise.all(all.map((x) => statusOf(x, { timeout: 3000 }).then((s) => (s.files || []).some((f) => f.fileKey === file), () => false)));
    svc = all.find((x, i) => held[i]) || null;
    if (!svc) health = [{ check: 'connected', ok: false, cause: 'plugin', said: `no service the Desktop Bridge dials has ${file} open` }];
    else { await figmaExec(svc, file, 'return 1', 10000, { does: 'reads', say: () => {} }); health = [{ check: 'answers', ok: true, said: 'a trivial call came back' }]; }
  } catch (e) { health = [{ check: 'answers', ok: false, cause: 'plugin', said: oneLine(e.message) }]; }
  const route = figmaRoute('read-live', health);
  if (route.refuse) return { unchecked: route.said };
  try {
    if (route.route === 'bridge') return { answer: await figmaExec(svc, file, code, 60000, { does: 'reads', say: () => {} }) };
    return { answer: await cloudExec(file, null, { keep: false })(code, 120000, { does: 'reads' }) };
  } catch (e) { return { unchecked: `the drawn sets could not be read through the ${route.route} route: ${oneLine(e.message)}` }; }
}

/* Figma's words for CSS's, by the Plugin API's and CSS's own documents (TextNode.textCase and textDecoration; CSS Text 3
   text-transform, CSS Text Decoration 3 text-decoration-line): a word not listed is given as Figma spells it, lowercased. */
const TEXT_CASE = { ORIGINAL: 'none', UPPER: 'uppercase', LOWER: 'lowercase', TITLE: 'capitalize' };
const TEXT_LINE = { NONE: 'none', UNDERLINE: 'underline', STRIKETHROUGH: 'line-through' };
/* The ring: excused only where m2-button.mjs's TAKES names its CSS property as a loss Figma has no field for, read from that
   one list (an outline and its offset; the ring is a layer of its own, a later milestone's). Where TAKES stops naming it, the
   ring is read as missing, since no read of a ring layer is built. Called, never run at load: the two files import each other. */
const ringOf = (css) => {
  const t = TAKES.find((x) => x.none({ kind: 'look', value: '0px' }, [css]));
  return { unread: t ? `Figma has no field for ${t.ruling} (m2-button.mjs TAKES)` : `m2-button.mjs TAKES names no loss for ${css}, and no ring layer is read` };
};
/* The caret's path as its shape (m2-button.mjs pathShape, the one normaliser): Figma keeps a vector's paths in the vector's
   own frame (VectorNode.vectorPaths), so each is moved by where the vector stands inside the caret, then compared shape for
   shape with the case's d; the same shape reads as the case's d, any other as Figma's own, moved. */
const moved = (shape, dx, dy) => shape.replace(/([MLCQA])([^MLCQAZ]*)/g, (_, c, nums) => {
  const v = nums.trim().split(/\s+/).map(Number), keep = c === 'A' ? 5 : 0;
  return `${c} ${v.map((x, i) => (i < keep ? x : Math.round((x + (i % 2 === (c === 'A' ? 1 : 0) ? dx : dy)) * 1000) / 1000)).join(' ')} `;
}).replace(/\s+/g, ' ').trim();
function caretShape(I, want) {
  const find = (n) => { for (const k of n.children || []) { if ((k.fields.vectorPaths || []).length) return k; const f = find(k); if (f) return f; } return null; };
  const v = find(I);
  if (!v) return { unread: 'no vector inside the caret' };
  const dx = (v.at?.[0] ?? 0) - (I.at?.[0] ?? 0), dy = (v.at?.[1] ?? 0) - (I.at?.[1] ?? 0);
  const shape = v.fields.vectorPaths.map((p) => pathShape(p.data)).filter((x) => x !== null).map((x) => moved(x, dx, dy)).join(' ');
  return { value: typeof want === 'string' && pathShape(want) === shape ? want : shape };
}
const SIDES = { top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left' };
const CORNERS = { tl: 'topLeftRadius', tr: 'topRightRadius', br: 'bottomRightRadius', bl: 'bottomLeftRadius' };
const SIZING = { HUG: 'hug', FILL: 'fill' };

/* Each case's reading of the drawn set, as the browser legs give theirs: { reading, access, ties } or { why }. The case's
   variant is the one whose variant properties are its options, matched by name, its state by the Figma name the facts give
   it; a text or a yes-or-no a layer takes from a component property (componentPropertyReferences) is the case's value of
   the option of that name. The parts are found as a person finds them: the root is the variant, the label the first text
   layer inside it (its words then judged as B.words), the caret the first instance inside it, the caret's line the first layer inside that with
   a stroke or a fill. A field bound to a variable ties to that variable's name; the ties are each variable's name, its
   steps joined by / or . as the token's path. A mode: the one the root resolves to in the collection whose modes are light
   and dark (judge.mjs figmaMode) is read as Figma gives it; the other is each bound variable's value in that mode, as
   Figma shows the variant on a page set to it, on every layer that does not set that collection itself (the nearest wins). */
function figmaReadings(kase, answer) {
  const V = answer.variables || {}, C = answer.collections || {};
  const ties = Object.fromEntries(Object.values(V).filter(Boolean).map((v) => [v.name.replace(/\//g, '.'), v.name]));
  const set = (answer.sets || []).find((s) => s.contract === kase.expected.component);
  if (!set || set.missing) return { why: `drawn.json names no set for ${kase.expected.component} that the file holds` };
  const word = (m) => (/dark/i.test(m) ? 'dark' : /light/i.test(m) ? 'light' : m);
  const modeCol = Object.keys(C).find((id) => C[id] && ['light', 'dark'].every((w) => Object.values(C[id].modes).some((m) => word(m) === w)));
  const names = modeCol ? Object.fromEntries(Object.entries(C[modeCol].modes).map(([id, m]) => [id, word(m)])) : {};
  const resolve = (id, modes, seen = []) => {
    const v = V[id];
    if (!v || seen.includes(id)) return undefined;
    const x = v.values[modes[v.collection] ?? C[v.collection]?.default];
    return x && typeof x === 'object' && x.alias ? resolve(x.alias, modes, [...seen, id]) : x;
  };
  const stateOf = (name) => String(kase.facts.find((f) => f.kind === 'state' && f.component === kase.expected.component && f.name === name)?.value?.figma ?? '').split('=');
  const hex = (col, alpha) => (alpha === 0 ? 'none' : `#${[col.r, col.g, col.b].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}${alpha < 1 ? Math.round(alpha * 255).toString(16).padStart(2, '0') : ''}`);
  const reading = {}, access = {};
  for (const c of kase.expected.cases) {
    reading[c.name] = {};
    const [stateProp, stateOpt] = stateOf(c.state);
    const optionOf = (n) => Object.keys(c.props).find((p) => sameWord(p, n));
    const v = set.variants.find((x) => !x.variant || Object.entries(x.variant).every(([k, o]) => (stateProp && sameWord(k, stateProp) ? sameWord(o, stateOpt) : optionOf(k) !== undefined && sameWord(String(c.props[optionOf(k)]), o))));
    access[c.name] = v ? { type: v.node.type, variant: !!v.variant } : null;
    if (!v) continue;
    const prop = (ref) => { const k = optionOf(String(ref).split('#')[0]); return k !== undefined ? c.props[k] : set.properties?.[ref]?.defaultValue; };
    const A = v.node;
    const shown = (n) => (n.refs?.visible ? !!prop(n.refs.visible) : n.visible !== false);
    const words = (n) => String(n.refs?.characters ? prop(n.refs.characters) : n.fields.characters ?? '');
    const find = (n, test, into = true) => { for (const k of n.children || []) { if (test(k)) return k; if (into || k.type !== 'INSTANCE') { const f = find(k, test, into); if (f) return f; } } return null; };
    const B = find(A, (k) => k.type === 'TEXT', false);
    const I = find(A, (k) => k.type === 'INSTANCE');
    const L = I && find(I, (k) => (k.fields.strokes || []).length || (k.fields.fills || []).length);
    const holder = (part) => (A.children || []).findIndex((k) => k === part || find(k, (x) => x === part));
    const at = figmaMode({ resolvedVariableModes: A.modes, explicitVariableModes: A.explicit }, modeCol, names);
    for (const mode of Object.keys(c.values)) {
      const r = {};
      if (at.unread) { for (const k of Object.keys(c.values[mode])) r[k] = { unread: modeCol ? at.unread : 'not read: no variable collection holds a light and a dark mode' }; reading[c.name][mode] = r; continue; }
      const own = at.mode === mode, to = Object.keys(names).find((id) => names[id] === mode);
      if (!own && (!to || modeCol in A.explicit)) continue;
      /* the modes a layer is read in: its own, or the other mode where neither it nor a layer between it and the variant sets the
         collection (the nearest wins, so a caret instance set to light keeps its vector light on a dark page) */
      const chain = (n, from = A) => { if (from === n) return [n]; for (const k of from.children || []) { const c = chain(n, k); if (c) return [from, ...c]; } return null; };
      const modesOf = (n) => (!own && !(chain(n) || [n]).some((k) => modeCol in k.explicit) ? { ...n.modes, [modeCol]: to } : null);
      const field = (n, f, alt) => { const id = n.bound[f] ?? (alt && n.bound[alt]), m = id && modesOf(n), raw = n.fields[f] ?? (alt ? n.fields[alt] : undefined); return { value: m ? resolve(id, m) ?? raw : raw, ...(id && V[id] && { tie: V[id].name }) }; };
      const paintOf = (n, f) => {
        const list = (n.fields[f] || []).filter((p) => p.visible && p.opacity > 0);
        if (!list.length) return { value: 'none' };
        if (list.length > 1) return { value: `${list.length} paints stacked` };
        const p = list[0], m = p.bound && modesOf(n), col = (m && resolve(p.bound, m)) || p.color;
        if (p.type !== 'SOLID' || !col) return { value: p.type.toLowerCase() };
        return { value: hex(col, (col.a ?? 1) * p.opacity), ...(p.bound && V[p.bound] && { tie: V[p.bound].name }) };
      };
      /* a shadow as Chrome computes box-shadow: its colour, x, y, blur and spread, inset last */
      const shadow = (n) => {
        const list = (n.fields.effects || []).filter((e) => e.visible && /SHADOW$/.test(e.type));
        if (!list.length) return { value: 'none' };
        const said = list.map((e) => { const m = e.bound && modesOf(n), col = (m && resolve(e.bound, m)) || e.color, a = +(col.a ?? 1).toFixed(3), rgb = [col.r, col.g, col.b].map((x) => Math.round(x * 255)).join(', '); return `${a < 1 ? `rgba(${rgb}, ${a})` : `rgb(${rgb})`} ${e.offset?.x ?? 0}px ${e.offset?.y ?? 0}px ${e.radius ?? 0}px ${e.spread ?? 0}px${e.type === 'INNER_SHADOW' ? ' inset' : ''}`; });
        const b = list.find((e) => e.bound && V[e.bound]);
        return { value: said.join(', '), ...(b && { tie: V[b.bound].name }) };
      };
      const lined = paintOf(A, 'strokes').value !== 'none';
      for (const [s, S] of Object.entries(SIDES)) {
        const w = lined ? field(A, `stroke${S}Weight`, 'strokeWeight') : { value: 0 };
        r[`A.line.${s}.width`] = w;
        r[`A.line.${s}.style`] = { value: w.value === 0 ? 'solid' : (A.fields.dashPattern || []).length ? 'dashed' : 'solid' };
        r[`A.line.${s}.colour`] = w.value === 0 ? { value: 'none' } : paintOf(A, 'strokes');
      }
      for (const [k, f] of Object.entries(CORNERS)) r[`A.corner.${k}`] = field(A, f, 'cornerRadius');
      const vertical = ALIGN.column.figma.includes(A.fields.layoutMode);
      const main = ALIGN.figma[A.fields.primaryAxisAlignItems] ?? `unmapped ${A.fields.primaryAxisAlignItems}`;
      const kids = (A.children || []).filter(shown);
      const cross = A.fields.counterAxisAlignItems === 'MIN' && kids.length && kids.every((k) => k.fields[vertical ? 'layoutSizingHorizontal' : 'layoutSizingVertical'] === 'FILL') ? 'stretch' : ALIGN.figma[A.fields.counterAxisAlignItems] ?? `unmapped ${A.fields.counterAxisAlignItems}`;
      Object.assign(r, {
        'A.ground': paintOf(A, 'fills'), 'A.pad.top': field(A, 'paddingTop'), 'A.pad.bottom': field(A, 'paddingBottom'), 'A.pad.left': field(A, 'paddingLeft'), 'A.pad.right': field(A, 'paddingRight'),
        'A.gap': field(A, 'itemSpacing'), 'A.width': SIZING[A.fields.layoutSizingHorizontal] ? { value: SIZING[A.fields.layoutSizingHorizontal] } : field(A, 'width'), 'A.height': field(A, 'height'),
        'A.align': { value: !A.fields.layoutMode || A.fields.layoutMode === 'NONE' ? 'no auto layout' : vertical ? `${cross}, ${main}` : `${main}, ${cross}` },
        'A.opacity': field(A, 'opacity'), 'A.shadow': shadow(A), 'A.ring.width': ringOf('outline-width'), 'A.ring.offset': ringOf('outline-offset'), 'A.ring.colour': ringOf('outline-color'),
      });
      if (B) {
        /* a line height or a spacing in pixels as it is, in percent of the size, AUTO as CSS's normal */
        const size = field(B, 'fontSize'), px = (x, auto) => { const o = x.value; if (!o || typeof o !== 'object') return x; return { ...x, value: o.unit === 'PIXELS' ? o.value : o.unit === 'PERCENT' ? +((size.value * o.value) / 100).toFixed(3) : auto }; };
        Object.assign(r, {
          'B.words': { value: words(B).trim() }, 'B.face': { value: B.fields.fontName?.family ?? B.fields.fontName }, 'B.weight': field(B, 'fontWeight'), 'B.size': size,
          'B.lineHeight': px(field(B, 'lineHeight'), 'normal'), 'B.letterSpacing': px(field(B, 'letterSpacing'), 'normal'), 'B.colour': paintOf(B, 'fills'),
          'B.case': { value: TEXT_CASE[B.fields.textCase] ?? String(B.fields.textCase).toLowerCase() }, 'B.underline': { value: TEXT_LINE[B.fields.textDecoration] ?? String(B.fields.textDecoration).toLowerCase() },
        });
      }
      r['C.placed'] = { value: !!I }; r['C.shown'] = { value: !!I && shown(I) };
      if (I) {
        const drawn = (answer.sets || []).find((s) => I.main && (s.node === I.main.set || s.node === I.main.id));
        r['C.icon'] = { value: drawn ? { contract: drawn.contract } : { name: I.main?.name ?? null } };
        Object.assign(r, { 'C.shape': caretShape(I, c.values[mode]['C.shape']?.value), 'C.size': field(I, 'width'), 'C.side': { value: B && holder(I) > holder(B) ? 'after' : 'before' } });
        if (L) Object.assign(r, { 'C.fill': paintOf(L, 'fills'), 'C.stroke': paintOf(L, 'strokes'), 'C.strokeWidth': field(L, 'strokeWeight') });
      }
      for (const k of Object.keys(c.values[mode])) if (!r[k]) r[k] = { unread: `no ${k[0] === 'B' ? 'label' : k[0] === 'C' ? (I ? 'line inside the caret' : 'caret') : 'root'} layer to read` };
      reading[c.name][mode] = r;
    }
  }
  return { reading, access, ties };
}
/* The drawn root, the Figma leg's reading of what the root is (the rule against a box that only looks right): each case
   has a variant, and it is a component in a component set, never a plain box drawn to look like one. */
function drawnRootFaults(kase, access) {
  const faults = [];
  for (const c of kase.expected.cases) {
    const r = access?.[c.name], at = `${c.name} · access`;
    if (!r) faults.push(`${at}: no variant of the drawn set has the case's options and state`);
    else if (r.type !== 'COMPONENT' || !r.variant) faults.push(`${at}: the drawn root is a ${r.type}${r.variant ? '' : ' outside a component set'}, not a variant of the set`);
  }
  return faults;
}

async function figmaLeg(kase, dir, out) {
  const project = process.env.ROUND_TRIP_PROJECT;
  if (!project) return unchecked('figma', 'ROUND_TRIP_PROJECT names no project, so there is no scratch file to draw into');
  const d = tool(['draw', dir, '--project', project, '--out', out]);
  if (d.code !== 0) return fail('figma', `draw exited ${d.code}: ${firstLine(d.out)}`);
  if (!fs.existsSync(path.join(out, 'drawn.json'))) return fail('figma', 'draw wrote no drawn.json');
  let drawn;
  try { drawn = JSON.parse(fs.readFileSync(path.join(out, 'drawn.json'), 'utf8')); } catch (e) { return fail('figma', `drawn.json does not parse: ${e.message}`); }
  if (!Array.isArray(drawn.sets)) return fail('figma', 'drawn.json names no sets');
  /* A stand-in's Figma (test-sound.mjs): what Figma would answer, from a file, only while ROUND_TRIP_TOOL runs a stand-in. */
  if (STANDIN && !process.env.ROUND_TRIP_FIGMA) return unchecked('figma', "a stand-in's drawing is read from ROUND_TRIP_FIGMA alone, never from Figma");
  const got = STANDIN ? { answer: JSON.parse(fs.readFileSync(process.env.ROUND_TRIP_FIGMA, 'utf8')) } : await askFigma(drawn.file, readCode(drawn.sets.map(({ contract, node }) => ({ contract, node }))));
  if (got.unchecked) return unchecked('figma', got.unchecked);
  if (!got.answer || typeof got.answer !== 'object' || Array.isArray(got.answer)) return unchecked('figma', `Figma answered the read with ${got.answer === null ? 'null' : Array.isArray(got.answer) ? 'a list' : typeof got.answer}, not the sets it reads`);
  const r = figmaReadings(kase, got.answer);
  return r.why ? fail('figma', r.why) : { name: 'figma', reading: r.reading, access: r.access, ties: r.ties, drawnRoot: true };
}

/* The three legs' readings of a contract or hand-written folder `dir`: the tool makes it into `out` and draws it.
   → [{ name, reading, ties } | { name, fails } | { name, unchecked }], in the order figma, react, web component. */
export async function readings(kase, dir, out) {
  if (!toolThere()) return ['figma', 'react', 'web component'].map((n) => fail(n, `no tool at ${path.relative(ROOT, TOOL)}`));
  const legs = [];
  const m = tool(['make', dir, '--out', out]);
  const madeFile = path.join(out, 'made.json');
  if (m.code !== 0 || !fs.existsSync(madeFile)) {
    const why = m.code !== 0 ? `make exited ${m.code}: ${firstLine(m.out)}` : 'make wrote no made.json';
    legs.push(fail('react', why), fail('web component', why));
  } else {
    const made = JSON.parse(fs.readFileSync(madeFile, 'utf8'));
    legs.push(await reactLeg(kase, made, out), await webComponentLeg(kase, made, out));
  }
  return [await figmaLeg(kase, dir, out), ...legs];
}

/* A leg's verdict through judge.mjs: { holds, line, detail }. */
export function judged(kase, l) {
  if (l.fails) return { holds: false, line: `${l.name}: fails: ${l.fails}`, detail: [] };
  if (l.unchecked) return { holds: false, line: `${l.name}: not checked: ${l.unchecked}`, detail: [] };
  const j = judge(kase.expected, l.reading, l.ties, { leg: l.name });
  return verdict(l.name, { ...j, faults: [...(l.drawnRoot ? drawnRootFaults(kase, l.access) : accessFaults(kase, l.access, l.name)), ...(j.faults || [])] });
}

async function main() {
  const kase = loadCase();
  /* A copy of start/ with nothing beside it, so the tool cannot read the answers (case.mjs scratchStart). */
  const legs = (await readings(kase, scratchStart(path.basename(kase.dir)), scratch('m1'))).map((l) => judged(kase, l));
  const held = legs.filter((l) => l.holds).length;
  console.log(`m1 button: ${held} of ${legs.length} legs hold`);
  for (const l of legs) { console.log(`  ${l.line}`); for (const d of l.detail.slice(0, 20)) console.log(`    ${d}`); }
  /* The picture of each mode is milestone 3's comparer's; until it exists this test never holds. */
  console.log('  pictures: not checked: milestone 3\'s comparer does not exist yet');
  process.exitCode = 1;
}

if (process.argv[1] && (() => { try { return pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return null; } })() === import.meta.url) {
  main().catch((e) => { console.log(`m1 button: could not run: ${e.message}`); process.exitCode = 2; });
}
