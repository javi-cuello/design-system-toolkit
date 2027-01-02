/* Each table row's round trip, measured on each side's own platform. Figma's side: every sample its converter writes
   (figma-words.mjs converterOf, svgConverter) is set on a fresh node in the project's scratch file and the fields read back
   from that node; it holds when each comes back the same. The CSS side: each sample is set on an element in Chrome (the
   tool's cdp reader) and the browser's computed value read; it holds when the browser takes the value, computes the same
   value again from what it computed, and computes no two samples of the row the same. Figma's own CSS text
   (node.getCSSAsync) is not either side's measure: it writes no display: none for a hidden layer. A minimum or maximum
   size needs auto layout (figma-fact:min-needs-auto-layout): each frame has it, in an auto-layout frame. Every node made
   is held as it is made and removed before the call returns (figma-fact:node-by-id-sublayer-refused). Cases: each sample
   of each row of the table, of each row dropped as lost (TRIP_LOST), and of each field a generated row's own
   converter writes (figma-words.mjs FIELD_WORDS), so a row added to the table is measured too.
     node tools/round-trip/trips.mjs --script <n|missing> prints batch n (20 cases), or the cases trips.json lacks, as plugin code, which the Desktop Bridge runs in the scratch
                                                       file (figma_execute); a weight case is in neither
     node tools/round-trip/trips.mjs --script weight <i> prints the i-th weight case alone: it loads each style of its family
     node tools/round-trip/trips.mjs --record <answer…> writes trips.json from the answers, refused unless each sum holds
     node tools/round-trip/trips.mjs --browser          measures the CSS side in Chrome into trips.json's browser
   Tested by test-css-pairs.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { converterOf, svgConverter, FIELD_WORDS, WEIGHT_CODE } from './figma-words.mjs';
/* FNV-1a of a text, as the plugin code computes it over its results: the record refuses an answer that is not Figma's whole. */
import { sum } from './css-pairs.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TRIPS = path.join(HERE, 'trips.json');
export const isCssRow = (r) => r && typeof r === 'object' && [].concat(r.css ?? []).length > 0 && [].concat(r.figma ?? []).length > 0 && !Object.hasOwn(r, 'contract') && !('exception' in r);
const conv = (r) => svgConverter(r) ?? converterOf(r);
const typeOf = (r) => (r.node === 'TEXT' ? 'TEXT' : svgConverter(r) || r.node === 'VECTOR' ? 'VECTOR' : 'FRAME');
const NOTHING = { tokens: new Map(), defaultMode: null };

/* The cases: { key, type, fields } for each sample of each CSS row with a converter, and of each FIELD_WORDS field. */
/* A case's key: the node type and the fields one sample writes, as trips.json keeps it. */
const keyOf = (...kase) => JSON.stringify(kase);

export function casesOf(rows) {
  const own = FIELD_WORDS.map((f) => ({ word: `(${f})`, css: '-', figma: f, ...(f === 'fontSize' ? { node: 'TEXT' } : {}) }));
  const out = new Map();
  for (const r of [...rows.filter(isCssRow), ...own]) {
    const w = conv(r);
    for (const v of w?.samples ?? []) {
      const p = w.put(v, NOTHING);
      if (p.why) continue;
      const type = typeOf(r), key = keyOf(type, p.fields);
      out.set(key, { key, type, fields: p.fields });
    }
  }
  return [...out.values()];
}

/* The plugin code for some cases: each node made, its fields set and read back, and every node removed. */
function tripScript(cases) {
  return `
const CASES = ${JSON.stringify(cases)};
const made = [];
const host = figma.createFrame(); made.push(host); host.name = 'round-trip trips'; host.x = -100000; host.y = -100000; host.layoutMode = 'HORIZONTAL';
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
${WEIGHT_CODE}
const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const two = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
const hex = (c) => '#' + [c.r, c.g, c.b].map(two).join('');
const paintIn = (p) => ({ type: 'SOLID', color: rgb(p.color), opacity: p.opacity ?? 1, visible: p.visible ?? true, blendMode: p.blendMode ?? 'NORMAL' });
const paintOut = (p) => (p.type === 'SOLID' ? { type: 'SOLID', color: hex(p.color), opacity: p.opacity, visible: p.visible, blendMode: p.blendMode } : { type: p.type });
const effectIn = (e) => ({ ...e, color: { ...rgb(e.color), a: e.color.length === 9 ? parseInt(e.color.slice(7), 16) / 255 : 1 } });
const effectOut = (e) => ({ type: e.type, color: hex(e.color) + (e.color.a === 1 ? '' : two(e.color.a)), offset: e.offset, radius: e.radius, spread: e.spread, visible: e.visible, blendMode: e.blendMode });
const out = {};
for (const c of CASES) {
  try {
    let n;
    if (c.type === 'TEXT') { n = figma.createText(); made.push(n); host.appendChild(n); n.characters = 'Ag'; }
    else if (c.type === 'VECTOR') { n = figma.createVector(); made.push(n); host.appendChild(n); n.vectorPaths = [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 10 L 0 10 Z' }]; }
    else { n = figma.createFrame(); made.push(n); host.appendChild(n); n.layoutMode = 'HORIZONTAL'; n.fills = []; }
    for (const [k, v] of Object.entries(c.fields)) {
      if (k === 'fontName') { const f = { family: v.family, style: v.style ?? 'Regular' }; await figma.loadFontAsync(f); n.fontName = f; }
      else if (k === 'fontWeight') { const why = await setWeight(n, n.fontName.family, v); if (why) throw new Error(why); }
      else if (k === 'fills' || k === 'strokes') n[k] = v.map(paintIn);
      else if (k === 'effects') n.effects = v.map(effectIn);
      else if (k === 'width') n.resize(v, n.height);
      else if (k === 'height') n.resize(n.width, v);
      else n[k] = v;
    }
    const back = {};
    for (const k of Object.keys(c.fields)) {
      const v = n[k];
      back[k] = typeof v === 'symbol' ? 'mixed' : k === 'fills' || k === 'strokes' ? v.map(paintOut) : k === 'effects' ? v.map(effectOut) : k === 'fontName' ? { family: v.family } : k === 'fontWeight' ? weightOf(n) : v;
    }
    out[c.key] = { back };
  } catch (e) { out[c.key] = { error: String((e && e.message) || e) }; }
}
let left = 0;
for (const m of made.reverse()) { try { m.remove(); } catch (e) { left++; } }
const text = JSON.stringify(out); let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
return { apiVersion: figma.apiVersion, left, removed: made.length - left, sum: h.toString(16), results: out };`;
}

/* Rows measured not to hold and dropped from the table, as table-sources.mjs generate() recorded them in
   table-sources.json, each with tripOf's why; generate() tries each again on its next run. */
const SOURCES = path.join(HERE, 'table-sources.json');
export const TRIP_LOST = fs.existsSync(SOURCES) ? Object.values(JSON.parse(fs.readFileSync(SOURCES, 'utf8')).dropped ?? {}).map((d) => d.row) : [];

/* A sample's browser case: the element its row's node type stands for, the property and the value. */
const cssKey = (type, prop, v) => `${type} ${prop}: ${v}`;

/* The browser cases a tripOf asked for and found unmeasured: --browser measures them too (a row generate() tries). */
const wanted = new Map();

/* A row's measured trip: { why } where a sample does not hold, else { written }, the Figma fields its samples write.
   `trips`: the recorded Figma answers by key (loadTrips); `browser`: the recorded Chrome answers by cssKey (loadBrowser). */
function measured(r, trips, browser) {
  const w = conv(r);
  if (!w?.samples) return { why: 'no converter writes its CSS to Figma\'s fields, so no round trip measures it' };
  const type = typeOf(r), written = new Set(), computed = new Map();
  for (const v of w.samples) {
    const p = w.put(v, NOTHING);
    if (p.why) return { why: `${v} is not written: ${p.why}` };
    Object.keys(p.fields).forEach((k) => written.add(k));
    const t = trips[keyOf(type, p.fields)];
    if (!t) return { why: `${v} on a ${type}: no trip measured (trips.mjs --script, --record)` };
    if (t.error) return { why: `${v} on a ${type}: Figma refused it: ${t.error}` };
    const g = w.get(t.back, p.bound || {});
    if (g.why || g.v !== v) return { why: `${v} came back from Figma ${g.why ? `as nothing: ${g.why}` : g.v}` };
    for (const prop of [].concat(r.css ?? [])) {
      const b = browser[cssKey(type, prop, v)];
      if (!b) { wanted.set(cssKey(type, prop, v), { type, prop, v }); return { why: `${prop}: ${v} on a ${type}: no browser trip measured (trips.mjs --browser)` }; }
      if (!b.specified) return { why: `${prop}: ${v}: the browser does not take it` };
      if (b.computed !== b.again) return { why: `${prop}: ${v}: the browser computes ${b.computed}, then ${b.again} from that` };
      const twin = computed.get(`${prop} ${b.computed}`);
      if (twin !== undefined) return { why: `${prop}: ${v} and ${twin}: the browser computes both as ${b.computed}` };
      computed.set(`${prop} ${b.computed}`, v);
    }
  }
  return { written };
}

/* The fields a row names that its measured trip never writes, when nothing else of its trip fails, or null. */
export function unwrittenOf(r, trips, browser = loadBrowser()) {
  return unwrittenIn(r, measured(r, trips, browser));
}
const unwrittenIn = (r, m) => {
  const off = m.why ? [] : [].concat(r.figma ?? []).filter((f) => !m.written.has(f));
  return off.length ? off : null;
};

/* Why a row's measured trip does not hold, or null. */
export function tripOf(r, trips, browser = loadBrowser()) {
  const m = measured(r, trips, browser);
  if (m.why) return m.why;
  const off = unwrittenIn(r, m);
  return off ? `the row names ${off.join(', ')}, which its round trip never writes (it writes ${[...m.written].join(', ')})` : null;
}

/* The browser cases of some rows: { type, prop, v } for each sample on each CSS property the row names. */
export function browserCasesOf(rows) {
  const out = new Map();
  for (const r of rows.filter(isCssRow)) {
    const w = conv(r);
    for (const v of w?.samples ?? []) for (const prop of [].concat(r.css ?? [])) out.set(cssKey(typeOf(r), prop, v), { type: typeOf(r), prop, v });
  }
  return [...out.values()];
}

/* What Chrome answers for each browser case: whether it takes the value, the computed value, and the computed value of
   that set again on a fresh element. */
function browserPage(cases) {
  const host = document.body, make = (type) => {
    if (type !== 'VECTOR') { const d = document.createElement('div'); host.append(d); return d; }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); host.append(svg);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.append(p); return p;
  };
  /* a path's d is the path element's attribute, its path data as written (SVG 2, paths.html#DProperty); its computed value is
     path("…"), which is CSS's d, so the computed value is set again as CSS */
  const one = (type, prop, v) => {
    const e = make(type);
    if (prop === 'd' && !/^path\(/.test(v)) { e.setAttribute('d', v); const c = getComputedStyle(e).getPropertyValue(prop); return { e, s: c === 'none' ? '' : v, c }; }
    e.style.setProperty(prop, v); const s = e.style.getPropertyValue(prop); return { e, s, c: getComputedStyle(e).getPropertyValue(prop) };
  };
  const out = {};
  for (const { type, prop, v } of cases) {
    const a = one(type, prop, v), b = one(type, prop, a.c);
    out[`${type} ${prop}: ${v}`] = { specified: a.s !== '', computed: a.c, again: b.c };
  }
  return out;
}

/* The recorded Chrome answers, by cssKey: {} where none were recorded. */
export const loadBrowser = () => (fs.existsSync(TRIPS) ? JSON.parse(fs.readFileSync(TRIPS, 'utf8')).browser?.results ?? {} : {});

/* The recorded trips, by key: {} where none were recorded. */
export const loadTrips = () => (fs.existsSync(TRIPS) ? Object.assign({}, ...JSON.parse(fs.readFileSync(TRIPS, 'utf8')).answers.map((a) => a.results)) : {});
/* Whether each answer in trips.json is the one Figma summed. */
export const tripsSummed = () => JSON.parse(fs.readFileSync(TRIPS, 'utf8')).answers.every((a) => sum(JSON.stringify(a.results)) === a.sum);


if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const [flag, file] = process.argv.slice(2);
  const rows = [...JSON.parse(fs.readFileSync(path.join(HERE, 'table.json'), 'utf8')).rows, ...TRIP_LOST];
  const cases = casesOf(rows);
  const SIZE = 20;
  const had = fs.existsSync(TRIPS) ? loadTrips() : {};
  /* a weight case loads each upright style of its family (WEIGHT_CODE), so each is its own call, well under the bridge's limit */
  const isWeight = (c) => 'fontWeight' in c.fields;
  if (flag === '--script' && file === 'weight') process.stdout.write(tripScript(cases.filter(isWeight).slice(Number(process.argv[4] ?? 0), Number(process.argv[4] ?? 0) + 1)));
  else if (flag === '--script' && file === 'missing') process.stdout.write(tripScript(cases.filter((c) => !had[c.key] && !isWeight(c))));
  else if (flag === '--script') process.stdout.write(tripScript(cases.filter((c) => !isWeight(c)).slice(Number(file ?? 0) * SIZE, (Number(file ?? 0) + 1) * SIZE)));
  else if (flag === '--browser') (async () => {
    /* not awaited at the top: table-sources.mjs imports this module, which has to finish loading first */
    const { launch, newPage, attach, navigate, call, chromeVersion } = await import('../shared/cdp.mjs');
    const browser = await launch();
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://round-trip.test/blank.html', { html: '<!doctype html><html><body></body></html>' });
      const { generate } = await import('./table-sources.mjs');
      generate(rows.filter((r) => r && typeof r === 'object'), undefined, loadTrips());
      /* each field a generated row's own converter writes, on each CSS name meanings.json gives a meaning that field has:
         a row added to the table is measured on the CSS side too */
      const meanings = JSON.parse(fs.readFileSync(path.join(HERE, 'meanings.json'), 'utf8'));
      const own = FIELD_WORDS.flatMap((f) => {
        const means = new Set(Object.values(meanings.figma[f]?.means ?? {}).flat());
        return Object.entries(meanings.css).filter(([, m]) => [].concat(m.means ?? []).some((x) => means.has(x))).map(([css]) => ({ word: `(${f})`, css, figma: f, ...(f === 'fontSize' ? { node: 'TEXT' } : {}) }));
      });
      const results = await call(tab, browserPage, [...new Map([...browserCasesOf([...rows, ...own]), ...wanted.values()].map((c) => [cssKey(c.type, c.prop, c.v), c])).values()]);
      const doc = JSON.parse(fs.readFileSync(TRIPS, 'utf8'));
      doc.browser = { about: 'Written by trips.mjs --browser from Chrome\'s answers, never by hand: for each sample on each CSS property of a row, whether the element takes it, its computed value, and the computed value of that set again.', measured: new Date().toISOString().slice(0, 10), chrome: chromeVersion().trim(), results };
      fs.writeFileSync(TRIPS, `${JSON.stringify(doc, null, 1)}\n`);
      console.log(`trips.json: ${Object.keys(results).length} browser cases`);
    } finally { await browser.close(); }
  })();
  else if (flag === '--record' && file) {
    const results = {};
    let removed = 0, apiVersion;
    /* the answers recorded before, kept: an answer is Figma's whole, never cut */
    const answers = fs.existsSync(TRIPS) ? JSON.parse(fs.readFileSync(TRIPS, 'utf8')).answers : [];
    for (const a of answers) Object.assign(results, a.results);
    removed = fs.existsSync(TRIPS) ? JSON.parse(fs.readFileSync(TRIPS, 'utf8')).removed : 0;
    for (const f of process.argv.slice(3)) {
      const raw = JSON.parse(fs.readFileSync(f, 'utf8')), r = raw.result ?? raw;
      if (!r?.results || r.left !== 0) { console.error(`refused: ${f}: no results, or nodes left behind`); process.exit(1); }
      if (sum(JSON.stringify(r.results)) !== r.sum) { console.error(`refused: ${f}: the results are not the ones Figma summed`); process.exit(1); }
      Object.assign(results, r.results); removed += r.removed; apiVersion = r.apiVersion; answers.push({ sum: r.sum, results: r.results });
    }
    const gone = cases.filter((c) => !results[c.key]).length;
    if (gone) { console.error(`refused: ${gone} of the table's ${cases.length} cases were not run (--script 0 to ${Math.ceil(cases.filter((c) => !isWeight(c)).length / SIZE) - 1}, --script weight 0 to ${cases.filter(isWeight).length - 1})`); process.exit(1); }
    const kept = fs.existsSync(TRIPS) ? JSON.parse(fs.readFileSync(TRIPS, 'utf8')).browser : undefined;
    fs.writeFileSync(TRIPS, `${JSON.stringify({ about: 'Written by trips.mjs --record from the Desktop Bridge\'s answers to trips.mjs --script, never by hand: Figma\'s raw answer for each case, the fields read back from the node and node.getCSSAsync() in answers before 2026-12-31\'s (read by no measure), each answer summed by the plugin code.', recorded: { by: 'tools/round-trip/trips.mjs', on: new Date().toISOString().slice(0, 10), from: 'figma', checkedBy: 'tools/round-trip/test-css-pairs.mjs "trips.json holds every case of the table, each answer the one Figma summed"' }, figmaApi: apiVersion, removed, answers, browser: kept }, null, 1)}\n`);
    console.log(`trips.json: ${Object.keys(results).length} cases, ${removed} nodes made and removed`);
  } else { console.error('usage: trips.mjs --script | --record <answer.json> | --browser'); process.exit(2); }
}
