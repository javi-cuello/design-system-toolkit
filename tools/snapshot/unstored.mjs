#!/usr/bin/env node
/*
 * Why a main a stored component places was never stored. The stored snapshot names the keys (graph.cjs `unstored`:
 * an instance whose set key no stored component has); only Figma can say why, so the file is asked, read-only, for
 * each main by its id:
 *
 *   deleted   a local main no page reaches: deleted from the file, kept by Figma for its instances (component-graph's
 *             `orphan`). The snapshot walks one from 0.141.0 on (code.js remoteMet, ORPHAN_PAGE): a store taken
 *             before holds none, and a re-take stores it.
 *   remote    another library's main: remoteMet should have walked it; the run stopped before it or took it back
 *             unread (its "left unread" line in the run's output).
 *   local     a main on a page: on a page the walk skips (an icon or Scratch page), else a walk or store fault.
 *   missing   Figma gives no node for the id.
 *   other     the id holds another key's node: the file asked is not the placing one.
 *
 *   node tools/snapshot/unstored.mjs --project <label> [--file <fileKey>]    the list, then Figma's answer per main
 *   node tools/snapshot/unstored.mjs --project <label> --offline              the list alone
 */
import { createRequire } from 'node:module';
import fs, { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url);

/* The mains placed by a key the store does not hold, one per key and the file placing it (an id is the file's own):
   { key, id, file, instanceOf, from: [folders] }. A spec's file is its `file`, as the store's index records it. */
export function unstoredOf(specs, icons = []) {
  const { graphOf } = req('./graph.cjs');
  const by = new Map();
  for (const u of graphOf({ specs, icons }).unstored) {
    const at = `${u.file}\u0000${u.key}`;
    if (!by.has(at)) by.set(at, { key: u.key, id: u.id, file: u.file, instanceOf: u.instanceOf, from: [] });
    const e = by.get(at); if (!e.id) e.id = u.id; if (!e.from.includes(u.from)) e.from.push(u.from);
  }
  return [...by.values()];
}

/* In the file, read-only: each main by its id, what it is and where it lives. */
export const inFile = (ids) => `
const out = [];
for (const id of ${JSON.stringify(ids)}) {
  let n = null;
  try { n = await figma.getNodeByIdAsync(id); } catch (e) { out.push({ id, error: String(e && e.message || e) }); continue; }
  if (!n) { out.push({ id, found: false }); continue; }
  let p = n; while (p && p.type !== 'PAGE') p = p.parent;
  const set = n.parent && n.parent.type === 'COMPONENT_SET' ? n.parent : null;
  out.push({ id, found: true, type: n.type, name: n.name, remote: n.remote === true, removed: n.removed === true, key: (set || n).key || null, page: p ? p.name : null });
}
return out;`;

/* Figma's answer for one main, as one of the kinds above; `key`, the one the instance recorded: a node of another key at
   the id is not the main (an id is one file's). */
export function kindOf(a, key = null) {
  if (!a || a.error) return { kind: 'unread', why: a ? a.error : 'no answer' };
  if (!a.found) return { kind: 'missing', why: 'Figma gives no node for the id' };
  if (key && a.key && a.key !== key) return { kind: 'other', why: `the id holds ${a.name}, of key ${a.key.slice(0, 6)}: asked in a file that is not the placing one` };
  if (a.remote) return { kind: 'remote', why: "another library's main: the run's remote walk stopped before it or took it back unread" };
  if (!a.page || a.removed) return { kind: 'deleted', why: 'a local main no page reaches: deleted from the file, kept for its instances; the snapshot reads it from 0.141.0 on: re-take' };
  return { kind: 'local', why: `a local main on page "${a.page}": a page the walk skips, else a walk or store fault` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const label = opt('--project');
  if (!label) { console.error('usage: unstored.mjs --project <label> [--file <fileKey>] [--offline]'); process.exit(2); }
  const projects = req('./projects.cjs'), store = req('./store.cjs');
  const where = projects.layout(null, label);
  if (where.error) { console.error(where.error); process.exit(2); }
  const dir = where.paths && where.paths.components;
  if (!dir || !fs.existsSync(dir)) { console.error(`${label}: no stored components: take a snapshot first`); process.exit(2); }
  let index = {}; try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { index = {}; }
  const specs = store.readSpecs(dir).map(({ folder, spec }) => Object.assign(spec, { folder, file: (index[folder] || {}).file }));
  let tokens = null; try { tokens = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')); } catch { tokens = null; }
  const list = unstoredOf(specs, store.iconComponents(tokens).icons);
  console.log(`${list.length} main(s) placed by a key the store does not hold`);
  const line = (u, k = null) => `  ${k ? k.kind.padEnd(8) + ' ' : ''}${u.key.slice(0, 6)} ${u.id || '(no id recorded)'} ${u.instanceOf} — ${k ? k.why + '; ' : ''}in ${u.from.join(', ')}`;
  if (!list.length || argv.includes('--offline')) { for (const u of list) console.log(line(u)); process.exit(0); }
  const { libraryOf } = await import('../parity/project.mjs');
  const lib = libraryOf(label);
  if (lib.error) { console.error(`${label}: ${lib.error}`); process.exit(2); }
  const { serviceOf } = await import('../figma-audit/probe.mjs');
  const { figmaExec } = await import('../figma-audit/services.mjs');
  // (each file asked for the ids its own components placed: --file for all, else the placing one's, else the library's)
  const files = new Map();
  for (const u of list) { const f = opt('--file') || u.file || lib.libKey; if (!files.has(f)) files.set(f, []); files.get(f).push(u); }
  for (const [file, rows] of files) {
    if (!file) { for (const u of rows) console.log(line(u, { kind: 'unasked', why: 'no file to ask: give --file' })); continue; }
    let svc;
    try { svc = await serviceOf(where, file); } catch (e) { console.error(`${label}: ${e.message}`); process.exit(2); }
    // (one route: the project's docs service, the one serviceOf finds or starts; under a trial root it starts none)
    if (!svc) { console.error(`${label}: no docs service serves ${where.audit} for ${file}: start it with node tools/figma-audit/server.mjs --data ${where.audit} --port ${where.port || "<the project's own port, from its project block>"}, then run the Desktop Bridge plugin in that file (--offline lists the mains alone)`); process.exit(2); }
    let answers;
    try { answers = await figmaExec(svc, file, inFile(rows.map((u) => u.id).filter(Boolean)), 60000, { does: 'reads' }); } catch (e) { console.error(`${label}: ${e.message}`); process.exit(2); }
    const byId = new Map((Array.isArray(answers) ? answers : []).map((a) => [a.id, a]));
    for (const u of rows) console.log(line(u, u.id ? kindOf(byId.get(u.id), u.key) : { kind: 'unasked', why: 'the instance recorded no id' }));
  }
  process.exit(0);
}
