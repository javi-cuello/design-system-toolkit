#!/usr/bin/env node
/*
 * node tools/component-contract/compare-rest-walk.mjs --projects <label,label…> [--only <folder,folder…>]
 *
 * The exactness proof of the REST readback (rest-walk.mjs): each stored round-trip file's `walked` drawing (the snapshot
 * plugin's own walk, kept by to-figma --verify) against the same drawn set read over REST and walked by the same code
 * in Node, byte for byte. Read-only: the machine's Figma token, no write to Figma or to a project. One row per
 * component: equal, differing (the fields), or unmeasured (what REST cannot give, said); a fact only one route can
 * state is no difference and is printed beside the verdict.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { unpackWalked } from './to-figma.mjs';
import { walkRest } from './rest-walk.mjs';
import { sharedOf } from '../tokens/names.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { limited } = require('../shared/figma-rest.cjs');

// (the text facts REST gives no field for: the caller says a text holds none, here by the stored walk recording none)
// (and an instance's scale-tool factor, snapshot 0.135.0: REST gives none, so a stored walk recording one is refused)
const UNSAID = /"(textWrapStyle|hangingPunctuation|hangingList|textDecoration\w*|scaleFactor)"/;

/* Each field at which two walks part, and whether only one route can state it (`alone`): that a layer sticks, and which
   layers a scrolling auto layout keeps in place (figma-fact:fixed-children-count-reads-0-in-auto-layout), REST's alone;
   a reaction's times, the plugin's alone (rest-walk.mjs TIMES). `scroller`: the layer above is such an auto layout. */
function parted(x, y, at = '', scroller = false) {
  if (JSON.stringify(x) === JSON.stringify(y)) return [];
  if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) {
    const auto = !!(x.layout && x.overflowDirection && !y.numberOfFixedChildren);
    return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => parted(x[k], y[k], `${at}.${k}`, k === 'children' || k === 'numberOfFixedChildren' ? auto : scroller));
  }
  const rest = y === undefined && ((/\.scrollBehavior$/.test(at) && (x === 'STICKY_SCROLLS' || (x === 'FIXED' && scroller))) || (/\.numberOfFixedChildren$/.test(at) && scroller));
  const plugin = x === undefined && /\.reactions\..*\.(transition\.duration|trigger\.(timeout|delay))$/.test(at);
  return [{ alone: rest || plugin, line: `${at}: rest ${JSON.stringify(x)}, stored ${JSON.stringify(y)}` }];
}
/* The fields at which two walks differ: ['<path>: rest <x>, stored <y>'], and those only one route states, no difference. */
export const differences = (x, y) => parted(x, y).filter((d) => !d.alone).map((d) => d.line);
export const oneSided = (x, y) => parted(x, y).filter((d) => d.alone).map((d) => d.line);
/* A component's printed row. */
export const rowLine = (r) => `${r.label}/${r.folder}\t${r.verdict}\t${r.ms} ms${r.why ? `\t${r.why.join('; ')}` : ''}${r.diff ? `\t${r.diff.length} field(s): ${r.diff.slice(0, 4).join(' | ')}` : ''}${r.alone ? `\tstated by one route alone: ${r.alone.join('; ')}` : ''}${r.unread ? `\tunread: ${r.unread.join('; ')}` : ''}`;

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const labels = (opt('--projects') || '').split(',').filter(Boolean), only = (opt('--only') || '').split(',').filter(Boolean);
  if (!labels.length) { console.error('usage: compare-rest-walk.mjs --projects <label,label…> [--only <folder,…>]'); process.exit(2); }
  const projects = require('../snapshot/projects.cjs'), { tokenFor } = require('../snapshot/version.cjs');
  const { libraryOf } = await import('../parity/project.mjs');
  const rows = [];
  for (const label of labels) {
    const where = projects.layout(null, label);
    const scratch = ((libraryOf(label).lib || {}).draw || {}).scratch;
    const token = tokenFor(where.repo, {}), lib = scratch;
    if (where.error || !scratch || !token) { console.error(`${label}: no project, draw.scratch or Figma token`); process.exit(2); }
    const tokens = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8'));
    let files = fs.readdirSync(path.join(where.projectDir, 'round-trip')).filter((f) => f.endsWith('.roundtrip.json')).map((f) => f.replace(/\.roundtrip\.json$/, '')).sort();
    if (only.length) files = files.filter((f) => only.includes(f));
    for (const folder of files) {
      // (a live draw rewrites these files: one gone or half written between listing and reading is skipped, said)
      let j; try { j = JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', `${folder}.roundtrip.json`), 'utf8')); } catch (e) { console.error(`${label}/${folder}: not read (${e.message.split('\n')[0]})`); continue; }
      if (!j.walked) continue;
      const stored = unpackWalked(j.walked), t0 = Date.now();
      const r = await limited(() => fetch(`https://api.figma.com/v1/files/${scratch}/nodes?ids=${encodeURIComponent(stored.id)}&geometry=paths`, { headers: { 'X-Figma-Token': token } }), { what: `${folder}'s drawing` });
      const d = r.ok && Object.values((await r.json()).nodes || {})[0];
      const row = { label, folder, ms: Date.now() - t0 };
      if (!d || !d.document) { rows.push({ ...row, verdict: `not found: ${stored.id} is no longer in the scratch file (${r.status})` }); continue; }
      const lookup = lib && (async (ids) => { const q = await limited(() => fetch(`https://api.figma.com/v1/files/${lib}/nodes?ids=${ids.map(encodeURIComponent).join(',')}&depth=1`, { headers: { 'X-Figma-Token': token } }), { what: 'swapped components' }); const nodes = Object.values((await q.json()).nodes || {}); return { components: Object.assign({}, ...nodes.map((x) => x && x.components)), componentSets: Object.assign({}, ...nodes.map((x) => x && x.componentSets)) }; });
      const out = await walkRest({ doc: d.document, components: d.components, componentSets: d.componentSets, styles: d.styles, pageName: stored.page, tokens, shared: sharedOf(tokens.collections), lookup, textDefaults: !UNSAID.test(JSON.stringify(stored)) });
      row.ms = Date.now() - t0;
      if (out.unmeasured) { rows.push({ ...row, verdict: 'unmeasured', why: out.unmeasured }); continue; }
      const diff = differences(out.comp, stored), alone = oneSided(out.comp, stored);
      rows.push({ ...row, verdict: diff.length ? 'differs' : 'equal', ...(diff.length && { diff }), ...(alone.length && { alone }), ...(out.unread && { unread: out.unread }) });
    }
  }
  for (const r of rows) console.log(rowLine(r));
  const n = (v) => rows.filter((r) => r.verdict === v).length;
  console.log(`${rows.length} component(s): ${n('equal')} equal, ${n('differs')} differ, ${n('unmeasured')} unmeasured, ${rows.length - n('equal') - n('differs') - n('unmeasured')} not found`);
  void HERE;
}
