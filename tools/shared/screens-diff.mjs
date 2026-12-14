// A screen as Figma's REST API reads it at a saved version, against the same screen now: every layer paired by its
// place (the index path, never its name: two siblings may share one), every field compared with object keys in one
// order, each box relative to the screen's own, so a moved screen is not a difference. Read-only.
//
//   node tools/shared/screens-diff.mjs --file <fileKey> --version <version id> --screen <id> [--screen <id> …]
//   node tools/shared/screens-diff.mjs --file <fileKey> --versions        every version of the file, newest first, with titles
//
// Prints one JSON line per screen: { screen, id, layers: [before, now], differences, rows: [{ at, field, was, now }] }.
// Met live 2026-12-14: a screen a write changed was set back from these rows, then read 0 differences over 497 layers.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
// (what never compares: a layer's own id, which pairs nothing here, and its overrides list, which names ids; its
// component's id does compare: one file at two versions keeps its ids, and a swap between two imports of one component
// is a change no name shows)
const SKIP = new Set(['id', 'children', 'overrides', 'absoluteRenderBounds']);
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const box = (b, root) => (b && root ? [b.width, b.height, b.x - root.x, b.y - root.y].map(Math.round) : null);

// Every layer of a REST node tree, by its index path, with a readable trail of names. → [[key, trail, node]]
function layersOf(root) {
  const out = [];
  const walk = (n, key, trail) => { out.push([key, trail, n]); (n.children || []).forEach((c, i) => walk(c, key + '/' + i, trail + ' > ' + c.name)); };
  walk(root, '', root.name);
  return out;
}

// Two REST documents of one screen. → { layers: [a, b], differences, rows }
export function diffScreens(a, b, { cap = 40 } = {}) {
  const A = layersOf(a), B = new Map(layersOf(b).map((x) => [x[0], x])), ra = a.absoluteBoundingBox, rb = b.absoluteBoundingBox;
  const rows = []; let differences = 0;
  const add = (r) => { differences++; if (rows.length < cap) rows.push(r); };
  for (const [key, trail, x] of A) {
    const t = B.get(key);
    if (!t) { add({ at: trail, field: 'layer', was: x.type, now: null }); continue; }
    const y = t[2];
    if (x.name !== y.name || x.type !== y.type) add({ at: trail, field: 'layer', was: x.type + ' ' + x.name, now: y.type + ' ' + y.name });
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      if (SKIP.has(k) || k === 'name' || k === 'type') continue;
      const u = k === 'absoluteBoundingBox' ? box(x[k], ra) : sorted(x[k]), v = k === 'absoluteBoundingBox' ? box(y[k], rb) : sorted(y[k]);
      if (JSON.stringify(u) !== JSON.stringify(v)) add({ at: trail, field: k, was: JSON.stringify(u ?? null).slice(0, 120), now: JSON.stringify(v ?? null).slice(0, 120) });
    }
  }
  const keys = new Set(A.map((x) => x[0]));
  for (const [key, trail, y] of B.values()) if (!keys.has(key)) add({ at: trail, field: 'layer', was: null, now: y.type });
  return { layers: [A.length, B.size], differences, rows };
}

async function main(argv) {
  let file = null, version = null, list = false; const screens = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--file') file = argv[++i];
    else if (a === '--version') version = argv[++i];
    else if (a === '--screen') screens.push(argv[++i]);
    else if (a === '--versions') list = true;
    else throw new Error('unknown option ' + a);
  }
  if (!file || (!list && (!version || !screens.length))) throw new Error('usage: --file <fileKey> (--versions | --version <id> --screen <id>…)');
  const V = require('../snapshot/version.cjs'), { limited } = require('./figma-rest.cjs');
  const token = V.tokenFor(null, null); if (!token) throw new Error('no Figma token: set one with bin/set-key');
  const get = async (p) => { const r = await limited(() => fetch('https://api.figma.com/v1' + p, { headers: { 'X-Figma-Token': token } }), { what: p.split('?')[0] }); if (!r.ok) throw new Error(`Figma answered ${r.status} for ${p.split('?')[0]}`); return r.json(); };
  // (every version, newest first, page by page: autosaves soon push the one saved before a write past the first page)
  // (a page that brings no version not yet seen ends it)
  if (list) { const seen = new Set(); for (let p = `/files/${file}/versions?page_size=50`; p;) { const v = await get(p); const fresh = v.versions.filter((x) => !seen.has(x.id)); if (!fresh.length) break; for (const x of fresh) { seen.add(x.id); console.log(JSON.stringify({ id: x.id, at: x.created_at, title: x.label || null })); } const next = v.pagination && v.pagination.next_page; p = next ? next.replace('https://api.figma.com/v1', '') : null; } return; }
  const ids = encodeURIComponent(screens.join(','));
  const [was, now] = await Promise.all([get(`/files/${file}/nodes?ids=${ids}&version=${version}`), get(`/files/${file}/nodes?ids=${ids}`)]);
  for (const id of screens) {
    const a = was.nodes[id] && was.nodes[id].document, b = now.nodes[id] && now.nodes[id].document;
    if (!a || !b) { console.log(JSON.stringify({ id, missing: !a ? 'at the version' : 'now' })); continue; }
    console.log(JSON.stringify({ screen: a.name, id, ...diffScreens(a, b) }));
  }
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
