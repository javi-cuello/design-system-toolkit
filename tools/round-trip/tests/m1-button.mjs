#!/usr/bin/env node
/* Milestone 1 (README.md): the tool makes React and a web component of cases/go-button/start and draws it into the
   project's scratch file; every answer of expected.json is then held exactly against three readings: the Figma layer's
   field, React's computed value and the web component's, each tie against its variable or custom property (rule 17).
   First line "m1 button: N of 3 legs hold"; exit 0 all hold, 1 not, 2 could not run. Written by the test's hand. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadCase, tool, toolThere, scratch, firstLine, ROUND_TRIP, ROOT, TOOL } from './case.mjs';
import { judge, verdict } from './judge.mjs';
import { figmaRoute } from '../../shared/figma-route.mjs';
import { launch, newPage, attach, navigate, forceState, releaseStates, media, call } from '../../shared/cdp.mjs';

const kase = loadCase();
const out = scratch('m1');
const legs = [];
const fail = (name, why) => legs.push({ holds: false, line: `${name}: fails: ${why}`, detail: [] });
const unchecked = (name, why) => legs.push({ holds: false, line: `${name}: not checked: ${why}`, detail: [] });

/* The web component's parts as a person finds them (REFERENCE.md, The parts in the browser), read into the answers' keys.
   A tie is seen by moving its custom property: the field that follows it moves too. Runs in the page. */
function readParts(wording, keys, ties) {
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
    if (C) Object.assign(v, { 'C.shape': p && p.getAttribute('d'), 'C.size': C.getBoundingClientRect().width, 'C.fill': hex(getComputedStyle(p || C).fill), 'C.stroke': hex(getComputedStyle(p || C).stroke), 'C.strokeWidth': px(getComputedStyle(p || C).strokeWidth), 'C.side': B && (B.compareDocumentPosition(C) & Node.DOCUMENT_POSITION_FOLLOWING || C.getBoundingClientRect().left >= B.getBoundingClientRect().right) ? 'after' : 'before' });
    return v;
  };
  const base = read(), res = {};
  for (const k of keys) res[k] = k in base ? { value: base[k] } : { unread: k === 'C.icon' ? 'the browser does not name an icon component' : `no ${k[0] === 'B' ? 'label' : k[0] === 'C' ? 'caret' : 'root'} element to read` };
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

async function webComponentLeg(made) {
  const wc = made.components?.find((c) => c.contract === kase.expected.component)?.wc;
  if (!wc) return fail('web component', `made.json names no web component for ${kase.expected.component}`);
  const browser = await launch().catch((e) => e);
  if (browser instanceof Error) return unchecked('web component', `the browser did not start: ${browser.message}`);
  const reading = {};
  try {
    const tab = await attach(await newPage(browser));
    const url = 'http://round-trip.test/m1.html';
    const keys = [...new Set(kase.expected.cases.flatMap((c) => Object.values(c.values).flatMap((m) => Object.keys(m))))];
    for (const c of kase.expected.cases) {
      reading[c.name] = {};
      const attrs = Object.entries(c.props).map(([k, v]) => { const p = wc.props?.[k]; if (!p || p.text) return ''; if (p.attribute) return v === true ? ` ${p.attribute}` : v === false ? '' : ` ${p.attribute}="${v}"`; return ''; }).join('');
      const text = Object.entries(c.props).find(([k]) => wc.props?.[k]?.text)?.[1] ?? '';
      const css = (made.css || []).map((f) => `<style>${fs.readFileSync(path.join(out, f), 'utf8')}</style>`).join('');
      const mod = fs.readFileSync(path.join(out, wc.file), 'utf8');
      const html = `<!DOCTYPE html><html><head>${css}</head><body><form><${wc.tag}${attrs}>${text}</${wc.tag}></form><script type="module">${mod}</script></body></html>`;
      await navigate(tab, url, { html });
      for (const [k, v] of Object.entries(c.props)) if (wc.props?.[k]?.property) await call(tab, (tag, p, val) => { document.querySelector(tag)[p] = val; }, wc.tag, wc.props[k].property, v);
      for (const mode of Object.keys(c.values)) {
        await media(tab, { 'prefers-color-scheme': mode });
        const pseudo = { hover: 'hover', press: 'active', focus: 'focus-visible' }[c.state];
        if (pseudo) await forceState(tab, [{ selector: wc.tag, pseudo }]); else await releaseStates(tab);
        reading[c.name][mode] = await call(tab, readParts, c.props.wording, keys, made.tokens || {});
      }
    }
  } catch (e) { await browser.close(); return fail('web component', `the browser run broke: ${e.message}`); }
  await browser.close();
  legs.push(verdict('web component', judge(kase.expected, reading, made.tokens || {}, { leg: 'web component' })));
}

function reactLeg(made) {
  const r = made.components?.find((c) => c.contract === kase.expected.component)?.react;
  if (!r) return fail('react', `made.json names no React component for ${kase.expected.component}`);
  const need = createRequire(path.join(ROUND_TRIP, 'x.js'));
  for (const m of ['react', 'react-dom/server', 'typescript']) { try { need.resolve(m); } catch { return unchecked('react', `${m} does not resolve from tools/round-trip/ (README.md, What the tests leave out)`); } }
  return unchecked('react', 'rendering the .tsx in the browser is written once React is installed in the toolkit');
}

function figmaLeg() {
  const project = process.env.ROUND_TRIP_PROJECT;
  if (!project) return unchecked('figma', 'ROUND_TRIP_PROJECT names no project, so there is no scratch file to draw into');
  const d = tool(['draw', path.join(kase.start), '--project', project, '--out', out]);
  if (d.code !== 0) return fail('figma', `draw exited ${d.code}: ${firstLine(d.out)}`);
  const drawnFile = path.join(out, 'drawn.json');
  if (!fs.existsSync(drawnFile)) return fail('figma', 'draw wrote no drawn.json');
  const route = figmaRoute('read-live');
  return unchecked('figma', `the drawn sets are read through the ${route.route} route only on a machine with real Figma open; none was reached here`);
}

async function main() {
  if (!toolThere()) {
    for (const leg of ['figma', 'react', 'web component']) fail(leg, `no tool at ${path.relative(ROOT, TOOL)}`);
  } else {
    const m = tool(['make', kase.start, '--out', out]);
    const madeFile = path.join(out, 'made.json');
    if (m.code !== 0 || !fs.existsSync(madeFile)) {
      const why = m.code !== 0 ? `make exited ${m.code}: ${firstLine(m.out)}` : 'make wrote no made.json';
      fail('react', why); fail('web component', why);
    } else {
      const made = JSON.parse(fs.readFileSync(madeFile, 'utf8'));
      reactLeg(made);
      await webComponentLeg(made);
    }
    figmaLeg();
  }
  const held = legs.filter((l) => l.holds).length;
  console.log(`m1 button: ${held} of ${legs.length} legs hold`);
  for (const l of legs) { console.log(`  ${l.line}`); for (const d of l.detail.slice(0, 20)) console.log(`    ${d}`); }
  process.exitCode = held === legs.length && legs.length === 3 ? 0 : 1;
}

main().catch((e) => { console.log(`m1 button: could not run: ${e.message}`); process.exitCode = 2; });
