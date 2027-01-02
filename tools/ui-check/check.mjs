#!/usr/bin/env node
/*
 * tools/ui-check/check.mjs — the design-standard rules a rendered page can be held
 * to, measured in a headless browser. The frontend-build skill runs it when it
 * audits a build; a project's check may call it too.
 *
 *   node tools/ui-check/check.mjs <url> [<url> …] [--project <label>] [--width <px>] [--shots <dir>] [--allow <regex>]
 *
 * `--shots <dir>` also saves each page whole, at desktop width in light and
 * dark and at phone width, for a person to look at before the change ships:
 * the checks see what they measure, the screenshots show the rest.
 *
 * Exit 0 clean, 1 findings, 2 a page that could not be checked: one that crashed as it loaded is one (trouble.mjs);
 * a crash on a tab switch, after the page was measured, is a finding beside the rest.
 *
 * Each finding names the rule it breaks. The limits it applies are settings
 * (`interface` in standards/audit-settings.json, a project's own under the
 * same key in its context document), never numbers in this file.
 *
 * What it does not check: whether the page matches its design (parity,
 * code-standard's Design-to-code), the document's structure and what overflows
 * a box at the widths a project names (tools/parity/pages.mjs), and the stylesheets (tools/css-lint). Those have
 * owners; this reads only what design-standard owns.
 *
 * A finding names its design-standard rule by number, unlike a Figma scanner's
 * (which names the setting, for designers reading it in the file): this one is
 * read by whoever runs the audit, who looks the rule up.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { launch, newPage, attach, navigate, viewport, call, media, screenshot, findChrome } from '../shared/cdp.mjs';
import { htmlNames } from '../shared/web-names.mjs';
import { clearOf, outlineDrawn } from '../shared/outline.mjs';
import { htmlContent } from '../component-contract/html-content.mjs';
import { crashed, crashNote, allowFrom } from './trouble.mjs';

import { realpathSync } from 'node:fs';
const { interfaceLimits } = createRequire(import.meta.url)('../snapshot/projects.cjs');

const CHROME = findChrome();

/** The limits: the house's, under a project's own when one is named (projects.cjs interfaceLimits, their one reader). */
export const limits = (project) => interfaceLimits(project || null);

/* A section's headings, off HTML's own list of elements: an h1 names the page. */
const HEADINGS = htmlNames().names.filter((n) => /^h[2-6]$/.test(n)).join(', ');
/* What HTML always calls phrasing: words in a line, never a paragraph of their own. */
const ofKind = (kind, named = ([n]) => /^[a-z]+$/.test(n)) => Object.entries(htmlContent().elements).filter((e) => named(e) && e[1].categories.includes(kind)).map(([n]) => n.split(' ').at(-1)).join(', ');
const PHRASING = ofKind('phrasing'), EMBEDDED = ofKind('embedded', () => true); // (embedded: a picture, a film, a frame; HTML names svg "SVG svg")

const surveyed = (tab) => tab.evaluate(`(${survey})(${outlineDrawn}, ${clearOf}, ...${JSON.stringify([HEADINGS, PHRASING, EMBEDDED])})`); // (a function travels as its source)
/* Read in the page: each control the rules speak about, as plain data. */
function survey(outlineDrawn, clearOf, HEADING, PHRASING, EMBEDDED) {
  const label = (el) => el.getAttribute('aria-label') || (el.labels && el.labels[0] && el.labels[0].textContent.trim()) || el.getAttribute('name') || el.id || el.tagName.toLowerCase();
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const FACET = 'select, [role="group"], [role="radiogroup"]';
  // A segmented control: buttons for one choice of several, so exactly one pressed
  // or checked. Native radio inputs are a form question, which design-standard rule 4 does not limit.
  const groups = [...document.querySelectorAll('[role="group"], [role="radiogroup"]')].filter(shown).map((g) => {
    const pressed = [...g.querySelectorAll(':scope > button[aria-pressed]')];
    const radios = [...g.querySelectorAll('button[role="radio"]')];
    const opts = pressed.length ? pressed : radios;
    const on = opts.filter((o) => o.getAttribute('aria-pressed') === 'true' || o.getAttribute('aria-checked') === 'true' || o.checked).length;
    return { name: label(g), buttons: on === 1 ? opts.length : 0 };
  }).filter((g) => g.buttons);
  const tablists = [...document.querySelectorAll('[role="tablist"]')].filter(shown).map((t) => {
    const tabs = [...t.querySelectorAll('[role="tab"]')].filter(shown);
    return { name: label(t), rows: new Set(tabs.map((x) => Math.round(x.getBoundingClientRect().top))).size, tabs: tabs.length };
  });
  // A filter menu, not a form field: a field has a visible label of its own.
  const menus = [...document.querySelectorAll('select')].filter(shown).filter((s) => ![...(s.labels || [])].some(shown)).map((s) => {
    const opts = [...s.options];
    const first = opts[0] ? opts[0].text.trim() : '';
    const rest = /^all\b/i.test(first) ? opts.slice(1) : opts.filter((o) => o !== s.selectedOptions[0]);
    // (computed, so a stylesheet's hide counts as an attribute's or an inline one's does; an option goes with its group)
    return { name: label(s), disabled: s.disabled, first, choosable: rest.filter((o) => !o.disabled).length, hidden: opts.filter((o) => [o, o.parentElement].some((x) => getComputedStyle(x).display === 'none')).length };
  });
  // A bar: the nearest box around a search field that also holds a facet, up to three levels out.
  const bars = [...document.querySelectorAll('input[type="search"]')].filter(shown).flatMap((q) => {
    let box = q.parentElement;
    for (let i = 0; box && i < 3 && ![...box.querySelectorAll(FACET)].some(shown); i++) box = box.parentElement;
    const facets = box ? [...box.querySelectorAll(FACET)].filter(shown) : [];
    if (!facets.length) return [];
    return [{ name: label(box), facetAfterSearch: facets.some((f) => q.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING) }];
  });
  // A heading, with the room above it and the room before its own text. Not measured: an h1 (no section stands above it),
  // one straight under or over another heading, one with its text beside it, one under a picture, and one under a kicker (a
  // line nearer to it than to what is above that line, so the line belongs to the heading). A heading in a row with a
  // button, a count or an icon is measured from the row, since what follows the row is its text.
  const near = (el, step) => { let x = el[step]; while (x && !shown(x)) x = x[step]; return x; };
  const before = (el) => { for (let x = el; x && x !== document.body; x = x.parentElement) { const p = near(x, 'previousElementSibling'); if (p) return p; } return null; };
  const BESIDE = 'a[href], button, input, select, textarea, summary, [role="button"], img, picture, svg';
  // Where a box starts or ends as the eye sees it: its own edge where it, or a ::before or ::after of it, draws anything
  // there (a border but the one across, an outline, a shadow, an image, a blur, any colour, words of a ::before), or holds a shadow root, unread here; else where its words or its children
  // do, so the padding of a box that draws nothing, and a border nobody sees, is room like a gap is.
  const clear = clearOf(outlineDrawn);
  const draws = (s, el, across) => ['Top', 'Right', 'Bottom', 'Left'].some((k) => k !== across && parseFloat(s[`border${k}Width`]) > 0 && !clear(s[`border${k}Color`])) || !!outlineDrawn(s, el)
    || s.boxShadow.split(/,(?![^(]*\))/).some((x) => x !== 'none' && !clear(x.trim().replace(/\).*/, ')'))) || [s.backgroundImage, s.borderImageSource, s.backdropFilter].some((x) => x !== 'none') || !clear(s.backgroundColor);
  const words = (c) => getComputedStyle(c).display === 'inline' && !c.matches(EMBEDDED) && !c.querySelector(EMBEDDED);
  const kidsOf = (el) => [...el.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? kidsOf(c) : shown(c) && getComputedStyle(c).position !== 'fixed' ? [c] : []));
  const edge = (el, side) => {
    const s = getComputedStyle(el), box = el.getBoundingClientRect()[side], down = side === 'bottom', across = down ? 'Top' : 'Bottom', kids = kidsOf(el);
    if (el.shadowRoot || draws(s, el, across) || ['::before', '::after'].map((k) => getComputedStyle(el, k)).some((k) => !/^(?:none|normal)$/.test(k.content) && (k.content !== '""' || draws(k)))) return box;
    if (!kids.length || kids.some(words) || [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) return box - (down ? 1 : -1) * (parseFloat(s[down ? 'paddingBottom' : 'paddingTop']) + parseFloat(s[down ? 'borderBottomWidth' : 'borderTopWidth'])); // (a border there draws nothing, or its edge was the answer)
    return Math[down ? 'min' : 'max'](box, Math[down ? 'max' : 'min'](...kids.map((c) => edge(c, side))));
  };
  const gap = (a, b) => (a && b ? edge(b, 'top') - edge(a, 'bottom') : null);
  const texts = (x) => { const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) if (w.currentNode.data.trim()) out.push(w.currentNode.parentElement); return out; };
  const small = (x) => x.matches(PHRASING) || ((x.matches(BESIDE) || x.querySelector(BESIDE)) && texts(x).every((p) => p.closest(BESIDE)));
  const row = (h) => {
    for (let b = h; b && b !== document.body; b = b.parentElement) {
      const r = b.getBoundingClientRect(), by = [near(b, 'previousElementSibling'), near(b, 'nextElementSibling')].filter((x) => x && Math.min(r.bottom, x.getBoundingClientRect().bottom) - Math.max(r.top, x.getBoundingClientRect().top) > 1);
      if (!by.length) return b;
      if (!by.every(small)) return null;
    }
    return null;
  };
  const headings = [...document.querySelectorAll(HEADING)].filter(shown).flatMap((h) => {
    const box = row(h); if (!box) return [];
    let own = near(box, 'nextElementSibling');
    for (let x = box.parentElement; !own && x && x.matches('header, hgroup'); x = x.parentElement) own = near(x, 'nextElementSibling');
    const prev = before(box);
    if (!own || !prev || own.matches(HEADING) || (own.firstElementChild && own.firstElementChild.matches(HEADING)) || prev.matches(HEADING + ', img, picture, svg, video')) return [];
    const above = gap(prev, box), below = gap(box, own), over = before(prev), kicker = over && prev.getBoundingClientRect().top - edge(over, 'bottom'); // (a line's own box: a section's padding above its words is no room that makes it a kicker)
    if (above < 0 || below < 0 || (box.previousElementSibling === prev && (kicker === null || kicker > above))) return [];
    return [{ name: h.textContent.trim(), above: Math.round(above), below: Math.round(below) }];
  });
  return { groups, tablists, menus, bars, headings };
}

/* Which boxes stand side by side, kept in the page before it narrows; then, narrow, how each pair stands. */
function besides() {
  window.__uiCheckBesides = [...document.querySelectorAll('body, body *')].filter((b) => /flex|grid/.test(getComputedStyle(b).display)).flatMap((box) => {
    const k = [...box.children].filter((c) => c.getClientRects().length && ['static', 'relative'].includes(getComputedStyle(c).position)), out = [];
    for (let i = 1; i < k.length; i++) {
      const a = k[i - 1].getBoundingClientRect(), b = k[i].getBoundingClientRect();
      if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 && (b.left >= a.right - 1 || a.left >= b.right - 1)) out.push([k[i - 1], k[i]]);
    }
    return out;
  });
}
function narrowed() {
  const name = (el) => el.id || el.getAttribute('aria-label') || el.className || el.textContent.trim().slice(0, 40) || el.tagName.toLowerCase();
  const pairs = (window.__uiCheckBesides || []).filter((p) => p.every((x) => x.isConnected && x.getClientRects().length)).flatMap(([x, y]) => {
    const a = x.getBoundingClientRect(), b = y.getBoundingClientRect();
    const over = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1;
    return over || b.bottom <= a.top + 1 ? [{ first: name(x), second: name(y), over }] : [];
  });
  // (the page scrolls by the root's overflow, or by the body's where the root sets none, https://drafts.csswg.org/css-overflow-3/#overflow-propagation;
  // hidden or clip, nobody can scroll it: what is cut off there is not judged here)
  const [root, body] = [document.documentElement, document.body].map((x) => getComputedStyle(x).overflowX), fixed = /^(?:hidden|clip)$/.test(root === 'visible' ? body : root);
  return { sideways: fixed ? 0 : document.scrollingElement.scrollWidth - document.documentElement.clientWidth, pairs };
}

/* Each tab chosen in turn, after the settle time: where its tab list sits, and
   a survey of what that view shows. A tab that is a link would leave the page,
   so its list is reported as not measured rather than clicked. */
async function tabTops(tab, settle) {
  const lists = await call(tab, () => [...document.querySelectorAll('[role="tablist"]')]
    .filter((t) => t.getClientRects().length).map((t) => ({ name: t.getAttribute('aria-label') || t.id || 'tablist', tabs: t.querySelectorAll('[role="tab"]').length, links: t.querySelectorAll('a[href][role="tab"]').length })));
  const out = [], views = [], skipped = [];
  for (let l = 0; l < lists.length; l++) {
    if (lists[l].links) { skipped.push(lists[l].name); continue; }
    const tops = [];
    for (let i = 0; i < lists[l].tabs; i++) {
      const top = await call(tab, (l, i, settle) => {
        const list = [...document.querySelectorAll('[role="tablist"]')].filter((t) => t.getClientRects().length)[l];
        if (!list) return null;
        list.querySelectorAll('[role="tab"]')[i].click();
        return new Promise((r) => setTimeout(() => r(list.isConnected ? list.getBoundingClientRect().top + scrollY : null), settle));
      }, l, i, settle);
      if (top === null) break;
      tops.push(top);
      views.push(await surveyed(tab));
    }
    out.push({ name: lists[l].name, tops });
  }
  return { tops: out, views, skipped };
}

/** The findings for one page's survey and tab positions. Pure, so the test feeds it. */
export function judge(s, tops, L) {
  const f = [];
  for (const g of s.groups) if (g.buttons > L.maxSegments)
    f.push(`design-standard rule 4: "${g.name}" is ${g.buttons} segmented buttons; past ${L.maxSegments} a facet is a menu`);
  for (const t of s.tablists) if (t.rows > 1)
    f.push(`design-standard rule 3: tabs "${t.name}" wrap onto ${t.rows} rows; tabs keep one row and scroll`);
  for (const b of s.bars) if (b.facetAfterSearch)
    f.push(`design-standard rule 3: in "${b.name}" a facet follows the search; facets and toggles come first, search last`);
  for (const m of s.menus) {
    if (!m.choosable && !m.disabled) f.push(`design-standard rule 5: menu "${m.name}" offers nothing to choose and is not disabled`);
    if (m.hidden) f.push(`design-standard rule 5: menu "${m.name}" hides ${m.hidden} option(s); an option that leads nowhere is disabled, not hidden`);
    if (/^all\b(\s*\(\d+\))?$/i.test(m.first)) f.push(`design-standard rule 12: menu "${m.name}" opens on "${m.first}"; its first option names what "all" covers`);
  }
  for (const h of s.headings || []) if (h.below >= h.above)
    f.push(`design-standard rule 7: heading "${h.name}" stands ${h.below}px from its own text and ${h.above}px from what is above it; it sits nearer to what it introduces`);
  if (s.narrow) {
    if (s.narrow.sideways > L.shiftTolerance) f.push(`design-standard rule 19: the page scrolls sideways by ${s.narrow.sideways}px at ${L.phoneWidth}px wide; what stands side by side becomes one column`);
    for (const p of s.narrow.pairs) f.push(`design-standard rule 19: at ${L.phoneWidth}px wide "${p.second}" ${p.over ? 'lies over' : 'stands above'} "${p.first}", which comes first in the page; columns stack in reading order`);
  }
  for (const { name, tops: t } of tops) {
    const spread = Math.max(...t) - Math.min(...t);
    if (t.length > 1 && spread > L.shiftTolerance) f.push(`design-standard rule 2: switching tabs in "${name}" moves it ${Math.round(spread)}px; the layout holds still`);
  }
  return f;
}

/* The page whole, in the three looks a reviewer needs: desktop light and dark, phone. */
async function shoot(tab, url, dir, L, width) {
  // The port and the query too, so two sites side by side, or two views of one
  // page, do not overwrite each other's shots.
  const u = new URL(url), name = (u.port ? u.port + '-' : '') + (u.pathname.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home') + (u.search ? '-' + u.search.slice(1).replace(/[^\w-]+/g, '_') : '');
  const out = [];
  for (const [look, w, scheme] of [['desktop', width, 'light'], ['dark', width, 'dark'], ['phone', L.phoneWidth, 'light']]) {
    await media(tab, { 'prefers-color-scheme': scheme });
    await viewport(tab, w, L.viewportHeight);
    await navigate(tab, url, { until: 'networkIdle' });
    await new Promise((r) => setTimeout(r, L.settleMs));
    const h = Math.min(L.shotMaxHeight, await call(tab, () => document.documentElement.scrollHeight));
    await viewport(tab, w, h);
    const file = path.join(dir, `${name}-${look}.png`);
    fs.writeFileSync(file, Buffer.from(await screenshot(tab), 'base64'));
    out.push(file);
  }
  await media(tab, { 'prefers-color-scheme': 'light' });
  await viewport(tab, width, L.viewportHeight);
  return out;
}

/* How many pages are checked at once, each in a window of its own (cdp.mjs newPage: a tab behind another paints nothing) and
   a browser context of its own, so two pages of one site never write each other's storage. A page's time is nearly all
   waits for it to settle, so side by side they cost one page's; no more than the machine has cores, or a page settles late. */
export const atOnce = (cores = os.availableParallelism()) => Math.max(1, Math.min(4, cores));
export async function checkPages(urls, { project, width, shots, allow } = {}) {
  const L = limits(project);
  const browser = await launch({ chrome: CHROME });
  const results = [], left = [...urls.entries()];
  let unopened = '';
  const checker = async () => {
    let tab;
    // a window that does not open leaves its pages to the others
    try {
      tab = await attach(await newPage(browser.endpoint, { alone: true }));
      await viewport(tab, width || L.viewportWidth, L.viewportHeight);
    } catch (e) { unopened = String(e.message || e).split('\n')[0]; console.error(`a window did not open, its pages are left to the others: ${unopened}`); return; }
    for (let next; (next = left.shift());) {
      const [at, url] = next;
      try {
        // a blank page first, so what the last page said as it unloaded is not charged to this one
        await navigate(tab, 'about:blank');
        await navigate(tab, url, { until: 'networkIdle' });
        const broke = crashed(tab.trouble, allow);
        if (broke.length) { results[at] = { url, error: crashNote(broke, 'while it loaded') }; continue; }
        const s = await surveyed(tab);
        // narrow, then wide again, before a tab is pressed: the page as it opens is what stacks
        await call(tab, besides);
        await viewport(tab, L.phoneWidth, L.viewportHeight);
        await new Promise((r) => setTimeout(r, L.settleMs));
        s.narrow = await call(tab, narrowed);
        await viewport(tab, width || L.viewportWidth, L.viewportHeight);
        await new Promise((r) => setTimeout(r, L.settleMs));
        const { tops, views, skipped } = await tabTops(tab, L.settleMs);
        // Every view a tab shows is judged; a finding met in two views is said once.
        const findings = [...new Set([s, ...views].flatMap((v, i) => judge(v, i ? [] : tops, L)))];
        // a crash on a tab switch, or one late after load, is a finding beside the rest, which were measured
        for (const t of crashed(tab.trouble, allow)) findings.push(`the page failed after it loaded (a tab switch, or late work): ${t}`);
        const files = shots ? await shoot(tab, url, shots, L, width || L.viewportWidth) : [];
        results[at] = { url, findings, files, notMeasured: skipped.map((n) => `tabs "${n}" are links, so switching them was not measured`) };
      } catch (e) { results[at] = { url, error: String(e.message || e).split('\n')[0] }; }
    }
  };
  try { await Promise.all(Array.from({ length: Math.min(atOnce(), urls.length) }, checker)); } finally { await browser.close(); }
  for (const [at, url] of left) results[at] = { url, error: `not read: no window opened for it (${unopened})` };
  return results;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const args = process.argv.slice(2);
  const allow = allowFrom(args);
  const opt = (k) => { const i = args.indexOf(k); return i > -1 ? args.splice(i, 2)[1] : null; };
  const project = opt('--project'), width = Number(opt('--width')) || undefined, shots = opt('--shots');
  if (shots) fs.mkdirSync(shots, { recursive: true });
  if (!args.length) { console.error('usage: node tools/ui-check/check.mjs <url> [<url> …] [--project <label>] [--width <px>] [--shots <dir>] [--allow <regex>]'); process.exit(2); }
  const results = await checkPages(args, { project, width, shots, allow });
  let n = 0, errors = 0;
  for (const r of results) {
    if (r.error) { console.log(`ERROR ${r.url}\n     ${r.error}`); errors++; continue; }
    console.log(`${r.findings.length ? 'RED  ' : 'ok   '}${r.url}`);
    for (const x of r.findings) { console.log('     ' + x); n++; }
    for (const x of r.notMeasured) console.log('     not measured: ' + x);
  }
  console.log(errors ? `${errors} page(s) could not be checked` : n ? `${n} finding(s)` : 'clean');
  if (shots) console.log(`${results.reduce((k, r) => k + (r.files || []).length, 0)} screenshot(s) in ${shots}: look at every one before the change ships`);
  // 2 when a page could not be checked: a run that did not happen is never read as findings or as clean.
  process.exit(errors ? 2 : n ? 1 : 0);
}
