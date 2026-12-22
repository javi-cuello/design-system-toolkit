// sync-header.js - SKILL.md step 7: write the first sentence of each applied
// description into the documentation header on its component's page. Fill
// CONFIG from the rulebook and with the [componentId, markdown] pairs just
// applied, and send this file's body as the code of one figma_execute call.
// Never creates a header: a page without one, or a header without its body
// layer, is a report line. A row `not reached` lists the ids to send again.
const CONFIG = {
  headerName: null,        // the header component's name, from the rulebook
  headerBodyLayer: null,   // its body text layer's name
  docs: [
    // ["0:2345", "Purpose paragraph.\n\n## Usage\n- Item"]
  ]
};

const GONE = /does not exist/;
const safe = (fn, fallback) => { try { return fn(); } catch (e) { if (GONE.test(e && e.message)) return fallback; throw e; } };
// Every wait on Figma is bounded: Figma's desktop app can leave a lookup or a font
// load unanswered for good, and a batch of 20 docs then held the file for over
// 13 min (report e031d072). A lookup gets 11 s (as figma-audit's probe), a font
// 30 s (as to-figma's); silence is said, never taken for an answer. WAIT_MS, when
// set, is both bounds (the test's).
const SILENT = {};
const LOOKUP_MS = typeof WAIT_MS !== 'undefined' ? WAIT_MS : 11000;
const FONT_MS = typeof WAIT_MS !== 'undefined' ? WAIT_MS : 30000;
// The service's deadline for this call (figma-audit server.mjs, globalThis.__toolkitDeadline),
// less 10 s to answer: past it the rest is `not reached`, never run on after the caller gave up.
// No wait outlasts it: each bound is cut to the time left.
const left = () => { const d = globalThis.__toolkitDeadline; return d ? d - 10000 - Date.now() : Infinity; };
// A wait cut to it and run out has reached it (`spent`): its timer can fire a moment before the clock says so.
let spent = false;
const overTime = () => spent || left() <= 0;
const bounded = async (p, ms) => { let t; const rest = left(); try { return await Promise.race([p, new Promise((ok) => { t = setTimeout(() => { if (rest <= ms) spent = true; ok(SILENT); }, Math.max(0, Math.min(ms, rest))); })]); } finally { clearTimeout(t); } };
// The header is looked for outside components only, so the walk never enters one: a component
// can hold a layer named like the header, and a library page's mass is inside its sets.
const headersIn = (page) => {
  const out = [];
  const walk = (n) => safe(() => {
    if (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') return;
    if (n.name === CONFIG.headerName && n.type !== 'PAGE') { out.push(n); return; }
    for (const c of n.children || []) walk(c);
  }, undefined);
  walk(page);
  return out;
};
const pageOf = (n) => { let q = n; while (q && q.type !== 'PAGE') q = q.parent; return q; };
// Canvas text renders no markdown: backticks are stripped, or the header shows them.
const firstSentence = (md) => {
  const purpose = (md || '').split('\n')[0].trim();
  return (purpose.match(/^.*?\.(?=\s|$)/) || [purpose])[0].trim().replace(/`/g, '');
};

// One header per page: members of a virtual set share a sentence and write once.
// Every lookup comes first; one left unanswered (Figma busy) or the deadline ends the
// run before anything is written, each doc said, so no page is written from part of its docs.
const byPage = new Map();
const report = [];
for (const [i, [id, md]] of CONFIG.docs.entries()) {
  const n = overTime() ? SILENT : await bounded(figma.getNodeByIdAsync(id), LOOKUP_MS);
  if (n === SILENT) {
    // the docs already looked up are sent again too: their pages were not written
    const rest = [...[...byPage.values()].flatMap((x) => x.ids), ...CONFIG.docs.slice(i + 1).map((d) => d[0])];
    return report.concat([{ id, status: overTime() ? 'not reached' : 'no answer' }, { status: 'not reached', ids: rest }].filter((r) => !r.ids || r.ids.length));
  }
  const page = n && pageOf(n);
  if (!page) { report.push({ id, status: 'not found' }); continue; }
  if (!byPage.has(page.id)) byPage.set(page.id, { page, ids: [], sentences: new Set() });
  byPage.get(page.id).ids.push(id);
  byPage.get(page.id).sentences.add(firstSentence(md));
}
// Each font is asked once a run, its answer kept: a font left unanswered waits once, not per page.
const fonts = new Map();
const loadFont = (f) => {
  const k = JSON.stringify(f);
  if (!fonts.has(k)) fonts.set(k, bounded(figma.loadFontAsync(f), FONT_MS).then((v) => (v === SILENT ? 'no answer' : true), (e) => String(e && e.message || e)));
  return fonts.get(k);
};
const notReached = [];
for (const { page, ids, sentences } of byPage.values()) {
  if (overTime()) { notReached.push(...ids); continue; }
  if (sentences.size > 1) { report.push({ page: page.name, status: 'not written', why: 'components on this page have different first sentences' }); continue; }
  const sentence = [...sentences][0];
  const header = headersIn(page)[0];
  const body = header && header.findOne(n => safe(() => n.type === 'TEXT' && n.name === CONFIG.headerBodyLayer, false));
  if (!header) { report.push({ page: page.name, status: 'no header' }); continue; }
  if (!body) { report.push({ page: page.name, status: 'no body layer' }); continue; }
  // Mixed-font text throws on write: skip it and say so rather than end the batch.
  if (body.fontName === figma.mixed) { report.push({ page: page.name, status: 'mixed font' }); continue; }
  const before = body.characters.trim();
  const font = await loadFont(body.fontName);   // required before setting characters
  if (font !== true && overTime()) { notReached.push(...ids); continue; }
  if (font !== true) { report.push({ page: page.name, status: 'font not loaded', why: font }); continue; }
  body.characters = sentence;
  const row = { page: page.name, status: 'written', sentence };
  // Old text that is not a prefix of the new sentence was drift between canvas and panel.
  if (before && !sentence.startsWith(before)) row.drift = before.slice(0, 60);
  report.push(row);
}
if (notReached.length) report.push({ status: 'not reached', ids: notReached });
return report;
