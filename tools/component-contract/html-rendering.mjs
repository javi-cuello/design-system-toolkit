#!/usr/bin/env node
/*
 * The look the browser gives each HTML element before any sheet, as the HTML Standard's Rendering section states it.
 * html-rendering.json is that section, read by this file and never written by hand:
 *
 *   node html-rendering.mjs --from <saved rendering.html>   makes html-rendering.json again from
 *                                                           https://html.spec.whatwg.org/multipage/rendering.html
 *
 * Read: every rule that reaches an element by its name alone, a heading by its level (`:heading(2)`), a link by
 * `:link` and `:any-link`, and `[popover]`, the look any element takes as one. A rule that asks for more (an attribute, a state, a parent) is not the element's own look, and
 * an `!important` one is no author's to take back. Tested by test-to-code.mjs.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { htmlContent } from './html-content.mjs';

const FILE = new URL('./html-rendering.json', import.meta.url);
const text = (html) => html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const LEVELS = [1, 2, 3, 4, 5, 6];
// the elements a selector reaches by itself: its type, a heading's levels, a link's two (HTML, `:any-link`: an a or area)
const reached = (sel) => {
  const h = /^:heading(?:\(([\d,\s]+)\))?$/.exec(sel);
  if (h) return (h[1] ? h[1].split(',').map(Number).filter((n) => LEVELS.includes(n)) : LEVELS).map((n) => `h${n}`);
  if (sel === ':link' || sel === ':any-link') return ['a', 'area'];
  return /^[a-z][a-z0-9]*$|^\[popover\]$/.test(sel) ? [sel] : [];
};
const commas = (s) => { const out = ['']; let depth = 0; for (const ch of s) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) out.push(''); else out[out.length - 1] += ch; } return out.map((x) => x.trim()); };
export function renderingFrom(page, known = Object.keys(htmlContent().elements)) {
  const updated = text((/Last Updated[\s\S]{0,60}?<\/span>/.exec(page) || [''])[0]).replace('Last Updated ', '').trim();
  const elements = {};
  for (const [, block] of page.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)) {
    const css = text(block).replace(/\/\*[\s\S]*?\*\//g, '');
    if (!css.includes('@namespace')) continue; // an example, not the section's sheet
    // (a rule inside an at-rule is behind its condition: left with the braces it sits in)
    for (const [, prelude, body] of css.replace(/@namespace[^;]*;/g, '').replace(/@[^{;]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const own = body.split(';').map((d) => d.trim()).filter((d) => d && !/!\s*important$/.test(d)).map((d) => d.slice(0, d.indexOf(':')).trim());
      for (const el of commas(prelude).flatMap(reached)) if (known.includes(el) || el === '[popover]') elements[el] = [...new Set([...(elements[el] || []), ...own])];
    }
  }
  if (!updated || !elements.a || !elements.h1 || !elements.fieldset) throw new Error('html-rendering: the page is not the section this reads');
  return { source: `HTML Standard, Rendering, https://html.spec.whatwg.org/multipage/rendering.html, last updated ${updated}; the properties its sheet gives each element by its name alone`,
    heldBy: 'tools/component-contract/test-to-code.mjs "the rendering list reads what a rule gives an element by its name alone"',
    licence: 'Copyright WHATWG (Apple, Google, Mozilla, Microsoft), Creative Commons Attribution 4.0 International',
    elements: Object.fromEntries(Object.entries(elements).sort(([a], [b]) => (a < b ? -1 : 1))) };
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--from');
  if (at < 0 || !process.argv[at + 1]) { console.error('html-rendering: --from <saved rendering.html>'); process.exit(2); }
  const { elements, ...head } = renderingFrom(fs.readFileSync(process.argv[at + 1], 'utf8'));
  fs.writeFileSync(FILE, `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "elements": {\n${Object.entries(elements).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n  }\n}\n`);
}
