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
import { NAMES, loadCase, tool, toolThere, scratch, scratchStart, firstLine, onSignal, ROOT, TOOL } from './case.mjs';
import { judge, verdict, ALIGN, cssAlign, sameWord } from './judge.mjs';
import { figmaRoute } from '../../shared/figma-route.mjs';
import { PACKAGES, need } from './outside.mjs';
import { launch, newPage, attach, navigate, forceState, releaseStates, media, call } from '../../shared/cdp.mjs';

/* One leg's outcome: { name, reading, ties } to judge, or { name, fails } or { name, unchecked } with why. */
const fail = (name, why) => ({ name, fails: why });
const unchecked = (name, why) => ({ name, unchecked: why });

/* The web component's parts as a person finds them (REFERENCE.md, The parts in the browser), read into the answers' keys.
   A tie is seen by moving its custom property: the field that follows it moves too. Runs in the page. */
function readParts(wording, keys, ties, icon, ALIGN, points, cssAlignSource) {
  const deep = (root, test) => { for (const el of root.querySelectorAll('*')) { if (test(el)) return el; if (el.shadowRoot) { const f = deep(el.shadowRoot, test); if (f) return f; } } return null; };
  const A = deep(document, (e) => e.localName === 'button');
  if (!A) return { unread: 'no button on the page' };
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

/* The root as assistive tech finds it, the test's own reading (README.md, Milestone 1): from the DOM, the root's
   element, type and disabled state and whether an aria-hidden="true" on the caret or an ancestor inside the root hides
   it; from Chrome's accessibility tree (CDP Accessibility.getFullAXTree), the button's spoken name and disabled state
   and whether any image or graphic is exposed. Runs in the page, then in node. */
function readAccessDom() {
  const deep = (root, test) => { for (const el of root.querySelectorAll('*')) { if (test(el)) return el; if (el.shadowRoot) { const f = deep(el.shadowRoot, test); if (f) return f; } } return null; };
  const A = deep(document, (e) => e.localName === 'button');
  if (!A) return { unread: 'no button on the page' };
  const C = deep(A, (e) => e.localName === 'svg') || (A.shadowRoot && deep(A.shadowRoot, (e) => e.localName === 'svg'));
  let hidden = false;
  for (let n = C; n && n !== A; n = n.parentNode || n.host) if (n.nodeType === 1 && n.getAttribute('aria-hidden') === 'true') hidden = true;
  return { element: A.localName, type: A.type, disabled: A.matches(':disabled'), caret: !!C, caretHidden: C ? hidden : null };
}
async function readAccess(tab) {
  const dom = await call(tab, readAccessDom);
  if (dom.unread) return dom;
  await tab.send('Accessibility.enable');
  const { nodes } = await tab.send('Accessibility.getFullAXTree');
  const shown = nodes.filter((n) => !n.ignored);
  const buttons = shown.filter((n) => n.role?.value === 'button');
  const b = buttons[0];
  return {
    ...dom, buttons: buttons.length, name: b?.name?.value ?? null,
    axDisabled: !!b?.properties?.find((p) => p.name === 'disabled')?.value?.value,
    graphics: shown.filter((n) => NAMES.imageRoles.names.includes(n.role?.value)).length,
  };
}
/* Each case's access reading held against the facts and the case: the root's element (its part fact), the type
   (expected.json's type), one button whose spoken name is the wording, disabled as the case says in both readings,
   and a placed caret hidden from assistive tech when the caret's root carries aria-hidden="true" in the facts. */
export function accessFaults(kase, access, leg) {
  const comp = kase.expected.component;
  const element = kase.facts.find((f) => f.kind === 'part' && f.component === comp && f.part === 'root')?.value?.element;
  const icon = kase.facts.find((f) => f.kind === 'part' && f.component === comp && f.part === 'icon') && kase.facts.find((f) => f.kind === 'attribute' && f.part === 'root' && f.name === 'aria-hidden' && f.value === 'true' && f.component !== comp);
  const faults = [];
  for (const c of kase.expected.cases) {
    const r = access?.[c.name], at = `${c.name} · access`;
    if (!r) { faults.push(`${at}: missing, the ${leg} gave no reading of the root's element, type, name or disabled state`); continue; }
    if (r.unread) { faults.push(`${at}: ${r.unread}`); continue; }
    if (element && r.element !== element) faults.push(`${at}: element ${r.element} where the facts say ${element}`);
    if (kase.expected.type && r.type !== kase.expected.type) faults.push(`${at}: type ${r.type} where the answer is ${kase.expected.type}`);
    if (r.buttons !== 1) faults.push(`${at}: ${r.buttons} buttons in the accessibility tree, not 1`);
    if (!sameWord(r.name, c.props.wording)) faults.push(`${at}: spoken name ${JSON.stringify(r.name)} where the answer is ${JSON.stringify(c.props.wording)}`);
    if (r.disabled !== !!c.props.disabled || r.axDisabled !== !!c.props.disabled) faults.push(`${at}: disabled ${r.disabled} in the DOM and ${r.axDisabled} in the accessibility tree where the case says ${!!c.props.disabled}`);
    if (icon && c.props.caret && r.caret && (!r.caretHidden || r.graphics)) faults.push(`${at}: the caret is not hidden from assistive tech (aria-hidden ${r.caretHidden ? 'set' : 'not set'}, ${r.graphics} graphic(s) exposed)`);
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
/* Each case's page loaded and read in each mode, in each of that mode's runs. `page(c)` gives { html, selector, after(tab) }; the states are forced on `selector`. */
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
      access[c.name] = await readAccess(tab);
      for (const mode of Object.keys(c.values)) {
        const pseudo = { hover: 'hover', press: 'active', focus: 'focus-visible' }[c.state];
        for (const [system, near, far] of RUNS[mode]) {
          await media(tab, { 'prefers-color-scheme': system });
          await call(tab, (n, f) => { const form = document.querySelector('form') || document.body; for (const [el, v] of [[form, n], [document.documentElement, f]]) if (v) el.setAttribute('data-mode', v); else el.removeAttribute('data-mode'); }, near, far);
          if (pseudo) await forceState(tab, [{ selector: p.selector, pseudo }]); else await releaseStates(tab);
          const got = await call(tab, readParts, c.props.wording, keys, ties, icon, ALIGN, points, cssAlign.toString());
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
      /* The states are forced on the root, the button inside the tag, and the elements around it (REFERENCE.md, The parts
         in the browser); forced on the tag alone, the button never matched its own state. A button inside a shadow root
         is out of the selector's reach. */
      selector: `${wc.tag} button`,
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
    return { html: `<!DOCTYPE html><html><head>${sheets(made, dir)}${css.map((x) => `<style>${x}</style>`).join('')}</head><body><form>${markup}</form></body></html>`, selector: 'button' };
  };
  const read = await readPages(kase, page, made.tokens || {}, iconImport(file, dir));
  if (warnings.length) return fail('react', `React warned while rendering: ${[...new Set(warnings)].map((w) => w.split('\n')[0]).join('; ')}`);
  return leg('react', read, made.tokens || {});
}

function figmaLeg(kase, dir, out) {
  const project = process.env.ROUND_TRIP_PROJECT;
  if (!project) return unchecked('figma', 'ROUND_TRIP_PROJECT names no project, so there is no scratch file to draw into');
  const d = tool(['draw', dir, '--project', project, '--out', out]);
  if (d.code !== 0) return fail('figma', `draw exited ${d.code}: ${firstLine(d.out)}`);
  if (!fs.existsSync(path.join(out, 'drawn.json'))) return fail('figma', 'draw wrote no drawn.json');
  const route = figmaRoute('read-live');
  return unchecked('figma', `the drawn sets are read through the ${route.route} route only on a machine with real Figma open; none was reached here`);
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
  return [figmaLeg(kase, dir, out), ...legs];
}

/* A leg's verdict through judge.mjs: { holds, line, detail }. */
export function judged(kase, l) {
  if (l.fails) return { holds: false, line: `${l.name}: fails: ${l.fails}`, detail: [] };
  if (l.unchecked) return { holds: false, line: `${l.name}: not checked: ${l.unchecked}`, detail: [] };
  const j = judge(kase.expected, l.reading, l.ties, { leg: l.name });
  return verdict(l.name, { ...j, faults: [...(j.faults || []), ...accessFaults(kase, l.access, l.name)] });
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
