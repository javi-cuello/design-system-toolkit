#!/usr/bin/env node
/* Milestone 1 (README.md): the tool makes React and a web component of cases/go-button/start and draws it into the
   project's scratch file; every answer of expected.json is then held exactly against three readings: the Figma layer's
   field, React's computed value and the web component's, each tie against its variable or custom property (rule 17).
   First line "m1 button: N of 3 legs hold"; exit 0 all hold, 1 not, 2 could not run. Written by the test's hand.
   `readings` is exported: m2-button.mjs's mark 2b judges the same readings, so the two never read differently.
   How each field is read is README.md's (The facts, How a fact is read). */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { loadCase, tool, toolThere, scratch, firstLine, ROUND_TRIP, ROOT, TOOL } from './case.mjs';
import { judge, verdict } from './judge.mjs';
import { figmaRoute } from '../../shared/figma-route.mjs';
import { launch, newPage, attach, navigate, forceState, releaseStates, media, call } from '../../shared/cdp.mjs';

/* One leg's outcome: { name, reading, ties } to judge, or { name, fails } or { name, unchecked } with why. */
const fail = (name, why) => ({ name, fails: why });
const unchecked = (name, why) => ({ name, unchecked: why });

/* The web component's parts as a person finds them (REFERENCE.md, The parts in the browser), read into the answers' keys.
   A tie is seen by moving its custom property: the field that follows it moves too. Runs in the page. */
function readParts(wording, keys, ties, icon) {
  const deep = (root, test) => { for (const el of root.querySelectorAll('*')) { if (test(el)) return el; if (el.shadowRoot) { const f = deep(el.shadowRoot, test); if (f) return f; } } return null; };
  const A = deep(document, (e) => e.localName === 'button');
  if (!A) return { unread: 'no button on the page' };
  const B = deep(A.getRootNode() === document ? A : A.getRootNode(), (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === wording));
  const C = deep(A, (e) => e.localName === 'svg') || (A.shadowRoot && deep(A.shadowRoot, (e) => e.localName === 'svg'));
  const hex = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); if (a === 0) return 'none'; return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}${a < 1 ? Math.round(a * 255).toString(16).padStart(2, '0') : ''}`; };
  const px = (s) => (s === 'normal' ? s : parseFloat(s));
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
      'A.height': A.getBoundingClientRect().height, 'A.align': `${a.justifyContent}, ${a.alignItems}`, 'A.opacity': +a.opacity, 'A.shadow': a.boxShadow,
      'A.ring.width': a.outlineStyle === 'none' ? 0 : px(a.outlineWidth), 'A.ring.offset': px(a.outlineOffset), 'A.ring.colour': hex(a.outlineColor),
    });
    if (b) Object.assign(v, { 'B.words': B.textContent.trim(), 'B.face': b.fontFamily.split(',')[0].replace(/["']/g, '').trim(), 'B.weight': +b.fontWeight, 'B.size': px(b.fontSize), 'B.lineHeight': px(b.lineHeight), 'B.letterSpacing': px(b.letterSpacing), 'B.colour': hex(b.color), 'B.case': b.textTransform, 'B.underline': b.textDecorationLine });
    v['C.placed'] = !!C; v['C.shown'] = !!C && c.display !== 'none' && c.visibility !== 'hidden';
    /* the icon's component: the custom element the svg sits in, inside the root, by its tag; the React leg passes its import */
    if (C) { let h = C; while (h && h !== A) { if (h.localName && h.localName.includes('-') && h !== C) break; h = h.parentNode || h.host; } if (h && h !== A) v['C.icon'] = h.localName.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(''); }
    if (C) Object.assign(v, { 'C.shape': p && p.getAttribute('d'), 'C.size': C.getBoundingClientRect().width, 'C.fill': hex(getComputedStyle(p || C).fill), 'C.stroke': hex(getComputedStyle(p || C).stroke), 'C.strokeWidth': px(getComputedStyle(p || C).strokeWidth), 'C.side': B && (B.compareDocumentPosition(C) & Node.DOCUMENT_POSITION_FOLLOWING || C.getBoundingClientRect().left >= B.getBoundingClientRect().right) ? 'after' : 'before' });
    return v;
  };
  const base = read(), res = {};
  if (icon && base['C.placed']) base['C.icon'] = icon;
  for (const k of keys) res[k] = k in base ? { value: base[k] } : { unread: k === 'C.icon' ? 'no custom element holds the caret, and no import names it' : `no ${k[0] === 'B' ? 'label' : k[0] === 'C' ? 'caret' : 'root'} element to read` };
  /* each made custom property moved on the document's root, one at a time: a field that moves follows it */
  for (const prop of new Set(Object.values(ties))) {
    const was = document.documentElement.style.getPropertyValue(prop);
    document.documentElement.style.setProperty(prop, prop.includes('colour') || prop.includes('color') || prop.includes('plate') || prop.includes('words') ? '#123456' : '7.5px');
    const moved = read();
    for (const k of keys) if (res[k] && 'value' in res[k] && JSON.stringify(moved[k]) !== JSON.stringify(base[k])) res[k].tie = prop;
    document.documentElement.style.setProperty(prop, was);
  }
  return res;
}

/* Each case's page loaded and read in each mode: dark is `prefers-color-scheme: dark` emulated, light is `light`. `page(c)` gives { html, selector, after(tab) }; the states are forced on `selector`. */
async function readPages(kase, page, ties, icon) {
  const browser = await launch().catch((e) => e);
  if (browser instanceof Error) return { why: `the browser did not start: ${browser.message}`, unchecked: true };
  const reading = {};
  try {
    const tab = await attach(await newPage(browser));
    const keys = [...new Set(kase.expected.cases.flatMap((c) => Object.values(c.values).flatMap((m) => Object.keys(m))))];
    for (const c of kase.expected.cases) {
      reading[c.name] = {};
      const p = page(c);
      await navigate(tab, 'http://round-trip.test/m1.html', { html: p.html });
      if (p.after) await p.after(tab);
      for (const mode of Object.keys(c.values)) {
        await media(tab, { 'prefers-color-scheme': mode });
        const pseudo = { hover: 'hover', press: 'active', focus: 'focus-visible' }[c.state];
        if (pseudo) await forceState(tab, [{ selector: p.selector, pseudo }]); else await releaseStates(tab);
        reading[c.name][mode] = await call(tab, readParts, c.props.wording, keys, ties, icon);
      }
    }
  } catch (e) { await browser.close(); return { why: `the browser run broke: ${e.message}` }; }
  await browser.close();
  return { reading };
}
const leg = (name, r, ties) => (r.why ? (r.unchecked ? unchecked(name, r.why) : fail(name, r.why)) : { name, reading: r.reading, ties });
const sheets = (made, dir) => (made.css || []).map((f) => `<style>${fs.readFileSync(path.join(dir, f), 'utf8')}</style>`).join('');

async function webComponentLeg(kase, made, dir) {
  const wc = made.components?.find((c) => c.contract === kase.expected.component)?.wc;
  if (!wc) return fail('web component', `made.json names no web component for ${kase.expected.component}`);
  const mod = fs.readFileSync(path.join(dir, wc.file), 'utf8');
  const page = (c) => {
    const attrs = Object.entries(c.props).map(([k, v]) => { const p = wc.props?.[k]; if (!p?.attribute) return ''; return v === true ? ` ${p.attribute}` : v === false ? '' : ` ${p.attribute}="${v}"`; }).join('');
    const text = Object.entries(c.props).find(([k]) => wc.props?.[k]?.text)?.[1] ?? '';
    return {
      html: `<!DOCTYPE html><html><head>${sheets(made, dir)}</head><body><form><${wc.tag}${attrs}>${text}</${wc.tag}></form><script type="module">${mod}</script></body></html>`,
      selector: wc.tag,
      after: async (tab) => { for (const [k, v] of Object.entries(c.props)) if (wc.props?.[k]?.property) await call(tab, (tag, p, val) => { document.querySelector(tag)[p] = val; }, wc.tag, wc.props[k].property, v); },
    };
  };
  return leg('web component', await readPages(kase, page, made.tokens || {}), made.tokens || {});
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

/* The placed icon's import in the .tsx: the one name bound from a relative module that is not a stylesheet. */
function iconImport(file) {
  const names = [...fs.readFileSync(file, 'utf8').matchAll(/import\s+(?:(\w+)|\{([^}]*)\})\s+from\s+['"](\.[^'"]+)['"]/g)]
    .filter((m) => !m[3].endsWith('.css')).flatMap((m) => (m[1] ? [m[1]] : m[2].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean)));
  return names.length === 1 ? names[0] : undefined;
}

async function reactLeg(kase, made, dir) {
  const r = made.components?.find((c) => c.contract === kase.expected.component)?.react;
  if (!r) return fail('react', `made.json names no React component for ${kase.expected.component}`);
  const need = createRequire(path.join(ROUND_TRIP, 'x.js'));
  for (const m of ['react', 'react-dom/server', 'typescript']) { try { need.resolve(m); } catch { return unchecked('react', 'React not installed'); } }
  const ts = need('typescript'), React = need('react'), server = need('react-dom/server');
  const file = path.join(dir, r.file), css = [];
  let Comp;
  try { Comp = loadTsx(file, need, ts, css)[r.export]; } catch (e) { return fail('react', `${r.file} did not load: ${e.message}`); }
  if (!Comp) return fail('react', `${r.file} exports no ${r.export}`);
  const page = (c) => {
    const props = {}; let children;
    for (const [k, v] of Object.entries(c.props)) { const p = r.props?.[k]; if (p === 'children') children = v; else if (p) props[p] = v; }
    const markup = server.renderToString(React.createElement(Comp, props, children));
    return { html: `<!DOCTYPE html><html><head>${sheets(made, dir)}${css.map((x) => `<style>${x}</style>`).join('')}</head><body><form>${markup}</form></body></html>`, selector: 'button' };
  };
  return leg('react', await readPages(kase, page, made.tokens || {}, iconImport(file)), made.tokens || {});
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
  return verdict(l.name, judge(kase.expected, l.reading, l.ties, { leg: l.name }));
}

async function main() {
  const kase = loadCase();
  const legs = (await readings(kase, kase.start, scratch('m1'))).map((l) => judged(kase, l));
  const held = legs.filter((l) => l.holds).length;
  console.log(`m1 button: ${held} of ${legs.length} legs hold`);
  for (const l of legs) { console.log(`  ${l.line}`); for (const d of l.detail.slice(0, 20)) console.log(`    ${d}`); }
  process.exitCode = held === legs.length && legs.length === 3 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => { console.log(`m1 button: could not run: ${e.message}`); process.exitCode = 2; });
}
