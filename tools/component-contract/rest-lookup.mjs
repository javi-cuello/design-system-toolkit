/*
 * The library file's keys a drawing wants (to-figma.mjs LOOKUP) read over Figma's REST API, read-only, for a library the
 * drawing is not drawn into: no plugin is run in that file. LOOKUP's own code runs in Node over a stand-in for the plugin
 * API's `figma` built from one GET of the file (its tree, with each page's shared plugin data, and its `styles`,
 * `components` and `componentSets` maps, which name the library's own and those its layers borrow, each with its key), so
 * the lookup has one owner and walks the layers in the order the plugin does. The run's call is `source`, the code string
 * to-figma.mjs sends the plugin (lookupSource), never a copy of it.
 *
 * What REST cannot give is said, never guessed: REST names no variable (its variables endpoints need a scope the
 * project's token lacks), and every one the stored tokens key is keyed already (storeKeys), so a wanted variable the
 * stored tokens name but hold no key for (a snapshot from before 0.52), or any wanted one where a layer binds another
 * library's variable no stored key names, is `unread`, and the caller counts the lookup unanswered for it: take the
 * snapshot again (or, for a lent one, it stays said). A
 * variable the stored tokens do not name at all, where every unnamed id is the file's own, is none of the library's
 * (the snapshot records every variable of the file itself): unfound, as the plugin's walk would leave it. A text with several styles
 * is read by the style REST names for the node, where the plugin skips it, and a colour style set on some of a text's
 * characters only is not seen (REST's override table was not met in a library to read it from); a private plugin data record is not given by
 * REST (records moved to shared plugin data, ADOPT).
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { limited } = require('../shared/figma-rest.cjs');

const STYLE_FIELDS = [['fillStyleId', 'fill'], ['strokeStyleId', 'stroke'], ['effectStyleId', 'effect']];

/* The plugin API LOOKUP reads, over a REST file (`file`: GET /v1/files/:key's answer; its `styles` map lists every local
   style, used or not, as getLocalPaintStylesAsync does: PCIhr's counts match its published list, 2026-12-11).
   → { figma, unnamed } (`unnamed`: the bound variable ids no stored key names, filled as LOOKUP asks). */
export function lookupFigma(file) {
  const styles = file.styles || {}, components = file.components || {}, componentSets = file.componentSets || {};
  const unnamed = new Set();
  const all = [];
  const view = (r, parent) => {
    // (REST calls a page CANVAS, the plugin PAGE)
    const n = { id: r.id, type: r.type === 'CANVAS' ? 'PAGE' : r.type, name: r.name, parent, boundVariables: r.boundVariables || {} };
    if (Array.isArray(r.fills)) n.fills = r.fills;
    if (Array.isArray(r.strokes)) n.strokes = r.strokes;
    if (n.type === 'PAGE') {
      n.getSharedPluginData = (ns, k) => (((r.sharedPluginData || {})[ns] || {})[k]) || '';
      // (REST gives no private plugin data: drawnPageOf reads it in a try)
      n.getPluginData = () => { throw new Error('REST gives no private plugin data'); };
    } else {
      // (the plugin gives an empty id where no style is set)
      for (const [k, s] of STYLE_FIELDS) n[k] = (r.styles && r.styles[s]) || '';
      if (r.type === 'TEXT') { n.textStyleId = (r.styles && r.styles.text) || ''; n.getStyledTextSegments = () => []; }
    }
    if (r.type === 'COMPONENT_SET' && componentSets[r.id]) n.key = componentSets[r.id].key;
    if (r.type === 'COMPONENT' && components[r.id]) n.key = components[r.id].key;
    if (r.type === 'INSTANCE') n.getMainComponentAsync = async () => { const c = components[r.componentId]; return c ? { name: c.name, key: c.key } : null; };
    all.push(n);
    for (const ch of r.children || []) view(ch, n);
    return n;
  };
  // (the document's own node is not among what root.findAll gives: its pages and every layer under them, in order)
  const root = { type: 'DOCUMENT', children: [] };
  for (const pg of (file.document || {}).children || []) root.children.push(view(pg, root));
  root.findAll = (f) => all.filter((x) => f(x));
  root.findAllWithCriteria = ({ types }) => all.filter((x) => types.includes(x.type));
  const styleType = (t) => (t === 'FILL' ? 'PAINT' : t);
  const figma = {
    root,
    loadAllPagesAsync: async () => {},
    getStyleByIdAsync: async (id) => (styles[id] ? { id, type: styleType(styles[id].styleType), name: styles[id].name, key: styles[id].key } : null),
    getLocalPaintStylesAsync: async () => Object.entries(styles).filter(([, s]) => s.styleType === 'FILL' && !s.remote).map(([id, s]) => ({ id, name: s.name, key: s.key })),
    variables: {
      // (REST names no variable: a lent one's id carries its key, but a key the stored tokens hold, storeKeys has keyed by
      // name already, so what is still wanted is behind an id no stored key names)
      getVariableByIdAsync: async (id) => { unnamed.add(String(id)); return null; },
    },
  };
  return { figma, unnamed };
}

/* The wanted variables a REST lookup could not tell absent (`want`: LOOKUP's want, `found`: its answer): each unfound one
   the stored tokens name (so unkeyed) behind an id REST names alone, or any unfound one behind a lent id no stored key
   names. → [] or the names. */
export function unreadVars(want, found, unnamed, tokens = {}) {
  if (!unnamed.size) return [];
  const named = new Set(Object.values(tokens.collections || {}).flatMap((col) => [...Object.keys(col.keys || {}), ...Object.values(col.values || {}).flatMap((m) => Object.keys(m || {}))]));
  const lent = [...unnamed].some((id) => id.includes('/')), own = [...unnamed].some((id) => !id.includes('/'));
  return (want.vars || []).filter((n) => !(found.vars || {})[n] && (lent || (own && named.has(n))));
}

/* LOOKUP over REST: one GET of the library file (`fileKey`), `source` (to-figma.mjs lookupSource(want)) run over it.
   → LOOKUP's answer, with `unread: { vars, why }` where a wanted variable could not be told absent. Throws, said, when the
   file cannot be read: no token, or Figma's refusal. */
export async function lookupOverRest({ fileKey, token, want, source, tokens = {}, timeout = 120000, fetch: send = globalThis.fetch, sleep }) {
  if (!token) throw new Error('no Figma token (FIGMA_TOKEN or ~/.config/figma/token) to read it over REST');
  const r = await limited(() => send(`https://api.figma.com/v1/files/${fileKey}?plugin_data=shared`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(timeout) }), { what: 'the library file', ...(sleep && { sleep }) });
  if (!r.ok) throw new Error(`Figma answered ${r.status} reading the library file ${fileKey} over REST`);
  const { figma, unnamed } = lookupFigma(await r.json());
  const found = await new (Object.getPrototypeOf(async () => {}).constructor)('figma', source)(figma);
  const vars = unreadVars(want, found, unnamed, tokens);
  return vars.length ? { ...found, unread: { vars, why: `${unnamed.size} bound variable(s) REST names by id alone; the stored tokens hold no key for the wanted one(s): take the snapshot again where they name it, or it is another library's` } } : found;
}
