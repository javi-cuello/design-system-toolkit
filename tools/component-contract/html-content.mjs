#!/usr/bin/env node
/*
 * What each HTML element may hold, as the HTML Standard's own index of elements states it, and whether a drawn page
 * keeps to it. html-content.json is that index, read by this file and never written by hand:
 *
 *   node html-content.mjs --from <saved indices.html> <saved interaction.html>      makes html-content.json again from
 *                                                          https://html.spec.whatwg.org/multipage/indices.html and
 *                                                          https://html.spec.whatwg.org/multipage/interaction.html
 *
 * What is read of each page (indexCut, focusCut) is kept in ui-check/vendor/html-standard/, where test-ships.mjs makes the file again.
 *
 * The index marks with an asterisk what holds only under a condition it leaves to the element's own section. The mark is
 * kept, and a child allowed under a condition is allowed here: the condition is not read (what may not sit inside an
 * interactive element at any depth is axe's nested-interactive).
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = new URL('./html-content.json', import.meta.url);
export const INDEX = new URL('../ui-check/vendor/html-standard/indices.html', import.meta.url);
export const FOCUS = new URL('../ui-check/vendor/html-standard/interaction.html', import.meta.url);
const words = (html) => html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const updatedOf = (page) => (/Last Updated[\s\S]{0,60}?<\/span>/.exec(page) || [''])[0];
const tableOf = (page) => { const at = page.indexOf('List of elements'); return at < 0 ? '' : page.slice(page.lastIndexOf('<table', at), page.indexOf('</table>', at) + 8); };
/* The part of the page that is read: when it was last updated, and the table of elements, each tag without its attributes. */
export const indexCut = (page) => `<!-- From https://html.spec.whatwg.org/multipage/indices.html, copyright WHATWG, CC BY 4.0 (LICENSE beside it); changed: only the date and the elements' table are kept, the tags without their attributes (html-content.mjs) -->\n${`${updatedOf(page)}\n${tableOf(page)}`.replace(/<([a-z][\w-]*)\s[^>]*>/gi, '<$1>')}\n`;
export function contentFrom(page) {
  const table = tableOf(page);
  if (!table) throw new Error('html-content: no list of elements in this page');
  const elements = {};
  for (const row of table.split(/<tr[ >]/).slice(1)) {
    const cells = row.split(/<t[dh](?=[ >])/).slice(1).map((c) => words(`<${c}`));
    if (cells.length !== 7) throw new Error(`html-content: a row of the elements' table has ${cells.length} cells, not seven: ${cells[0] || 'empty'}`);
    if (cells[0] === 'Element') continue;
    const list = (s) => s.split(';').map((x) => x.trim()).filter((x) => x && x !== 'none');
    for (const name of cells[0].split(',')) elements[name.trim()] = { categories: list(cells[2]), children: list(cells[4]) };
  }
  const updated = words(updatedOf(page)).replace('Last Updated ', '');
  if (!updated || !elements.div || !elements.button) throw new Error('html-content: the page is not the index this reads');
  return { source: `HTML Standard, Index of elements, https://html.spec.whatwg.org/multipage/indices.html, last updated ${updated}; a name with * holds under a condition the element's own section states`,
    licence: 'Copyright WHATWG (Apple, Google, Mozilla, Microsoft), Creative Commons Attribution 4.0 International', elements };
}
/* The elements the Standard says are focusable with no tabindex, each with what it asks of it (`attribute tabindex`, a null
   value; platform conventions aside). Its other rows are no element: one made draggable, an editing host, a navigable
   container, whose focus its own page takes. The part of the page that is read, and what it says. */
const FOCUS_LIST = /<p>\s*Modulo platform conventions[\s\S]*?<\/ul>/;
export const focusCut = (page) => `<!-- From https://html.spec.whatwg.org/multipage/interaction.html, copyright WHATWG, CC BY 4.0 (LICENSE beside it); changed: only the date and the list of what is focusable with no tabindex are kept, the tags without their attributes (html-content.mjs) -->\n${`${updatedOf(page)}\n${(FOCUS_LIST.exec(page) || [''])[0]}`.replace(/<([a-z][\w-]*)\s[^>]*>/gi, '<$1>')}\n`;
export function focusFrom(page) {
  const list = (FOCUS_LIST.exec(page) || [''])[0], out = {};
  for (const li of list.split('<li').slice(1)) { const m = /^([a-z][a-z0-9]*) elements\b\s*(.*)$/.exec(words(`<li${li}`)); if (m) out[m[1]] = m[2]; }
  if (!Object.hasOwn(out, 'button') || !Object.hasOwn(out, 'a')) throw new Error('html-content: no list of what is focusable in this page');
  return out;
}
/* html-content.json's text, from the two pages. */
export function contentJson(page, focus) {
  const { source, licence, elements } = contentFrom(page), head = { source, heldBy: 'tools/component-contract/test-ships.mjs "html-content.json is what the published index says"', licence, focusableFrom: `HTML Standard, The tabindex attribute, https://html.spec.whatwg.org/multipage/interaction.html#attr-tabindex, last updated ${words(updatedOf(focus)).replace('Last Updated ', '')}`, focusable: focusFrom(focus), elements: 0 };
  return `${JSON.stringify(head, null, 2).replace(/ 0\n}$/, () => ` {\n${Object.entries(elements).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n  }\n}`)}\n`;
}
export const htmlContent = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));

/* The index's names as plain ones: the asterisk and the word `content` or `elements` after a kind taken off. */
export const kindNames = (xs) => xs.map((x) => x.replace(/\*$/, '').replace(/ (content|elements)$/, ''));

/* In the page: every element under `scope` that sits where the index does not allow it, or that the index does not name
   (`<parent> > <child>`), and whether the markup, written out and parsed again, is the same tree. Runs there,
   handed in as source, so it closes over nothing. */
export const contentFaultsSource = () => `(scope, elements) => (${contentFaults})(scope, elements, ${kindNames})`;
function contentFaults(scope, elements, plain) {
  const root = document.querySelector(scope), faults = [], HTML = 'http://www.w3.org/1999/xhtml';
  const nameOf = (e) => (e.namespaceURI !== HTML ? (e.localName === 'svg' ? 'SVG svg' : e.localName === 'math' ? 'MathML math' : null) : e.localName.includes('-') ? 'autonomous custom elements' : e.localName);
  // (a transparent element holds what its own parent may; the scope stands for a body)
  const holds = (e) => {
    if (e === root) return ['flow'];
    const mine = plain((elements[nameOf(e)] || { children: [] }).children);
    return mine.includes('transparent') ? [...mine, ...holds(e.parentElement)] : mine;
  };
  for (const e of root.querySelectorAll('*')) {
    const name = nameOf(e), up = e.parentElement;
    if (e.namespaceURI !== HTML && !name) continue; // inside an svg or a formula: another standard's
    if (up !== root && up.namespaceURI !== HTML) continue;
    const own = elements[name], may = holds(up);
    if (!own) { faults.push(`${e.localName}: no element of HTML`); continue; }
    if (may.includes(name) || plain(own.categories).some((c) => may.includes(c))) continue;
    faults.push(`${up === root ? 'body' : up.localName} > ${e.localName}`);
  }
  for (const t of (function* () { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) yield w.currentNode; })()) {
    const up = t.parentElement;
    if (!t.data.trim() || (up !== root && up.namespaceURI !== HTML)) continue;
    if (!holds(up).some((x) => ['flow', 'phrasing', 'text'].includes(x))) faults.push(`${up.localName} > text`);
  }
  const written = root.innerHTML, again = new DOMParser().parseFromString(`<!doctype html><body>${written}`, 'text/html');
  if (again.body.innerHTML !== written || again.head.childNodes.length) faults.push('parsed again, the markup is another tree');
  const ids = [...root.querySelectorAll('[id]')].map((e) => e.id);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) faults.push(`id written twice: ${id}`);
  return [...new Set(faults)];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const at = process.argv.indexOf('--from');
  if (at < 0 || !process.argv[at + 2]) { console.error('html-content: --from <saved indices.html> <saved interaction.html>'); process.exit(2); }
  const cut = indexCut(fs.readFileSync(process.argv[at + 1], 'utf8')), focus = focusCut(fs.readFileSync(process.argv[at + 2], 'utf8')), json = contentJson(cut, focus);
  fs.writeFileSync(INDEX, cut); fs.writeFileSync(FOCUS, focus); fs.writeFileSync(FILE, json);
  console.log(`html-content: ${Object.keys(JSON.parse(json).elements).length} elements`);
}
