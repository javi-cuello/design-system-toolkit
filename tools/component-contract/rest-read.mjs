/*
 * A drawn set's reading over Figma's REST API, for --verify on the cloud route: the set's id from the page's `drawings`
 * record, taken once the record names the set the draw just made (Figma's saved copy trails the plugin by seconds), then
 * the plugin's own walk over it (rest-walk.mjs). Where REST cannot give all of the set, or the record never names it
 * within the wait, the reading is refused with why, and the caller reads the set through use_figma as before: every set
 * gets one reading, from the walk's code, by one route or the other.
 */
import { createRequire } from 'node:module';
import { NS } from './cloud-draw.mjs';
import { walkRest } from './rest-walk.mjs';

const require = createRequire(import.meta.url);
const { limited } = require('../shared/figma-rest.cjs');

/* → { comp } (the walk's component, as __headless gives it) or { why } (a refusal, said). `drew`: the id the draw made. */
export async function readOverRest({ fileKey, token, pageName, name, drew, tokens, shared = [], within = 90000, every = 3000, fetch: send = globalThis.fetch, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  if (!drew) return { why: 'the draw named no set id' };
  const get = async (url, what) => {
    const r = await limited(() => send(`https://api.figma.com/v1/files/${fileKey}${url}`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(120000) }), { what, sleep });
    if (!r.ok) throw new Error(`Figma answered ${r.status} reading ${what}`);
    return r.json();
  };
  let seen = null, d = null;
  try {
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
    const out = await walkRest({ doc: d.document, components: d.components, componentSets: d.componentSets, styles: d.styles, pageName, tokens, shared, lookup });
    return out.unmeasured ? { why: `REST cannot give all of it: ${out.unmeasured.join('; ')}` } : { comp: out.comp };
  } catch (e) { return { why: `REST failed: ${e.message.split('\n')[0]}` }; }
}

/* One reading of a set: over REST where it gives all of it, else through `figma()` (use_figma). → { comp, via, why }.
   `figma` is asked only on a refusal, so a set is read once. */
export async function readSet({ rest, figma }) {
  const r = await rest();
  return r.comp ? { comp: r.comp, via: 'rest' } : { comp: await figma(), via: 'figma', why: r.why };
}
