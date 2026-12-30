/*
 * A drawn set's reading over Figma's REST API, for --verify on the cloud route: the set's id from the page's `drawings`
 * record, taken once the record names the set the draw just made (Figma's saved copy trails the plugin by seconds), then
 * the plugin's own walk over it (rest-walk.mjs). Where REST cannot give all of the set, or the record never names it
 * within the wait, the reading is refused with why, and the caller reads the set through use_figma as before: every set
 * gets one reading, from the walk's code, by one route or the other.
 */
import { createRequire } from 'node:module';
import { NS } from '../shared/cloud-draw.mjs';
import { walkRest } from './rest-walk.mjs';

const require = createRequire(import.meta.url);
const { limited } = require('../shared/figma-rest.cjs');

/* A file's own REST read: (the path after its key, what is read, another file's key) → the answer, or an error saying the
   status. A 429 waited out by `limited`; the abort, 120000 ms, is the ceiling to-figma.mjs gives each use_figma reading. */
const restOf = ({ fileKey, token, fetch: send = globalThis.fetch, sleep }) => async (url, what, key = fileKey) => {
  const r = await limited(() => send(`https://api.figma.com/v1/files/${key}${url}`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(120000) }), { what, sleep });
  if (!r.ok) throw new Error(`Figma answered ${r.status} reading ${what}`);
  return r.json();
};

/* Whether each drawn set (`sets`: its id and its variants' ids, as its walk kept them) still stands in Figma's saved copy
   of the file: { stands: { id: true | why not }, version } or { why }. It stands where a page's record names it as its
   current drawing (a draw stopped before its reading was kept leaves the reading naming the set it superseded, which may
   still be there, in use) and the file holds it with those variants and no other. A component alone is its own one
   variant. An id the file does not hold comes back null (figma-fact:rest-nodes-null-when-absent); one the answer leaves
   out is neither, so the read failed. Twenty ids a request, as oracle-figma.mjs fetchSets: depth=1 brings each set's
   variants. */
export async function nodesStand({ fileKey, token, sets, fetch, sleep }) {
  if (!token) return { why: 'no Figma token: bin/set-key figma' };
  const get = restOf({ fileKey, token, fetch, sleep }), drawn = new Map(sets.map((x) => [x.id, x.variants])), stands = {};
  let version = null;
  try {
    const file = await get('?depth=1&plugin_data=shared', 'the pages'), current = new Set();
    version = file.version || null;
    for (const page of file.document.children || []) { const rec = ((page.sharedPluginData || {})[NS] || {}).drawings; if (rec) for (const id of Object.values(JSON.parse(rec).by || {})) current.add(id); }
    for (const id of drawn.keys()) if (!current.has(id)) stands[id] = 'no longer the drawing its page in the scratch file records';
    const want = [...drawn.keys()].filter((id) => current.has(id));
    for (let i = 0; i < want.length; i += 20) {
      const batch = want.slice(i, i + 20), r = await get(`/nodes?ids=${batch.map(encodeURIComponent).join(',')}&depth=1`, 'the recorded drawings'), nodes = r.nodes || {};
      for (const id of batch) {
        if (nodes[id] === undefined) throw new Error(`Figma's answer leaves out ${id}`);
        const d = nodes[id] && nodes[id].document, was = new Set(drawn.get(id)), now = d && (d.type === 'COMPONENT_SET' ? (d.children || []).map((v) => v.id) : [d.id]);
        stands[id] = !d ? 'deleted from the scratch file' : now.length === was.size && now.every((v) => was.has(v)) ? true : 'its variants in the scratch file are not those drawn';
      }
      version = r.version || null;
    }
  } catch (e) { return { why: String((e && e.message) || e).split('\n')[0] }; }
  return { stands, version };
}

/* → { comp } (the walk's component, as __headless gives it) or { why } (a refusal, said). `drew`: the id the draw made.
   `within`: how long the copy may take to name the drawn set. Our own bound, not Figma's: a draw's record showed in the copy
   within seconds, so 90 s leaves room, and past it use_figma reads the set, so the bound costs time, never a reading.
   `every`: the poll's gap, 6 s: GET file and file nodes are Tier 1, 15 a minute per user on a Full seat (developers.figma.com
   rest-api/rate-limits), shared with every other reader the account runs, so one poll takes at most 10 of them (a 3 s gap
   took 20, over it alone); `limited` backs off on a 429.
   `libraryKey`: the library whose tokens `tokens` hold; one edited after the tokens were stored may hold other values, so
   its set is read through use_figma. `textDefaults`: the drawing writes no text wrapping, hanging or decoration face.
   `wholeAt`: where the library recorded an instance's layers (code.js wholeAt), which this reading records alike. */
export async function readOverRest({ fileKey, token, pageName, name, drew, tokens, shared = [], libraryKey = null, textDefaults = false, wholeAt = null, within = 90000, every = 6000, fetch: send = globalThis.fetch, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  if (!drew) return { why: 'the draw named no set id' };
  const get = restOf({ fileKey, token, fetch: send, sleep });
  let seen = null, d = null;
  try {
    // (the tokens' own age: a variable's value the library changed since is no value REST can be held to)
    const at = Date.parse((tokens._meta && tokens._meta.version && tokens._meta.version.editedSince) || (tokens._meta && tokens._meta.snapshotAt) || '');
    if (libraryKey) {
      const lib = await get('?depth=1', 'the library', libraryKey);
      if (!(at > 0)) return { why: 'the stored tokens carry no snapshot time' };
      if (Date.parse(lib.lastModified) > at) return { why: `the library was edited ${lib.lastModified}, after the stored tokens (${new Date(at).toISOString()})` };
    }
    for (const end = Date.now() + within; ; await sleep(every)) {
      const page = ((await get('?depth=1&plugin_data=shared', 'the pages')).document.children || []).find((p) => p.name === pageName);
      let rec = null; try { rec = JSON.parse(((page.sharedPluginData || {})[NS] || {}).drawings).by; } catch { /* none yet */ }
      seen = rec && rec[name];
      if (seen === drew) {
        // (the node itself may trail the record by a moment: asked again within the wait)
        d = Object.values((await get(`/nodes?ids=${encodeURIComponent(drew)}&geometry=paths`, `${name}'s drawing`)).nodes || {})[0];
        if (d && d.document) break;
      }
      if (Date.now() >= end) return { why: `Figma's copy of the file still ${seen && seen !== drew ? `names ${seen}` : 'holds no record of it'} after ${Math.round(within / 1000)} s (the draw made ${drew})` };
    }
    const lookup = async (ids) => { const q = await get(`/nodes?ids=${ids.map(encodeURIComponent).join(',')}&depth=1`, 'swapped components'); const nodes = Object.values(q.nodes || {}); return { components: Object.assign({}, ...nodes.map((x) => x && x.components)), componentSets: Object.assign({}, ...nodes.map((x) => x && x.componentSets)) }; };
    const out = await walkRest({ doc: d.document, components: d.components, componentSets: d.componentSets, styles: d.styles, pageName, tokens, shared, lookup, textDefaults, wholeAt });
    return out.unmeasured ? { why: `REST cannot give all of it: ${out.unmeasured.join('; ')}` } : { comp: out.comp, ...(out.unread && { unread: out.unread }) };
  } catch (e) { return { why: `REST failed: ${e.message.split('\n')[0]}` }; }
}

/* One reading of a set: over REST where it gives all of it, else through `figma()` (use_figma). → { comp, via, why, unread }
   (`unread`: what REST leaves open in a reading that stands, rest-walk.mjs).
   `figma` is asked only on a refusal, so a set is read once. */
export async function readSet({ rest, figma }) {
  const r = await rest();
  return r.comp ? { comp: r.comp, via: 'rest', ...(r.unread && { unread: r.unread }) } : { comp: await figma(), via: 'figma', why: r.why };
}

/* The drawn set as --verify reads it: over REST (then through use_figma where REST refuses) only on the cloud route, with the
   id the draw made, and not for a target file; on the bridge, or with none of those, through use_figma alone, REST never
   asked. → { read: { id, live } | null, via?, why? }; `figma()` answers { id, live } (or null), `rest()` as readOverRest. */
export async function readDrawn({ cloud, drew, target, rest, figma }) {
  if (!(cloud && drew && !target)) return { read: await figma() };
  const got = await readSet({ rest, figma });
  return got.via === 'rest' ? { read: { id: got.comp.id, live: { components: [got.comp] } }, via: 'rest', ...(got.unread && { unread: got.unread }) } : { read: got.comp, via: 'figma', why: got.why };
}

/* The lines --verify prints of a reading (readDrawn's): its route, why `figma()` was asked, by the name its caller gives the
   tool it reads with (`tool`), and each fact left unread. */
export const saidOf = (name, got, tool) => [...(got.via ? [got.via === 'rest' ? `${name} read over REST` : `${name} read through ${tool} (${got.why})`] : []), ...(got.unread || []).map((why) => `${name} unread: ${why}`)];
