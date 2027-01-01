/* Figma's own pairing of its fields with CSS names: for each settable field figma-nodes.json gives a FRAME, a TEXT and a
   COMPONENT, the probe sets one value on a fresh node and reads node.getCSSAsync() (the CSS Figma's Dev Mode gives for a
   node) before and after; the CSS names whose value changed are the field's pair, Figma's own, never a match of names.
   A field is tried alone, as an auto-layout frame (FRAME, COMPONENT) and as a child of one, since Figma writes some CSS
   only there. Run only in a scratch file, through the Desktop Bridge (Figma's cloud answers getCSSAsync with nothing: a
   cloud run on 2026-12-31 paired no field): `node css-pairs.mjs --script <TYPE>` prints the plugin code for one node type
   (the bridge's figma_execute runs it; every node it made is held as it is made and removed before it returns:
   figma.getNodeByIdAsync can hang, figma-fact:node-by-id-sublayer-refused; Figma sums its answer, FNV-1a of the
   results), and `node css-pairs.mjs --record <answer…>` writes css-pairs.json, dated, with Figma's API version and a hash
   of its pairs, and css-pairs-raw.json, Figma's answers whole, refused unless every type was run, nothing was left behind
   and each answer is the one Figma summed. Tested by test-css-pairs.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NODES = path.join(HERE, '..', 'component-contract', 'figma-nodes.json');
export const PAIRS = path.join(HERE, 'css-pairs.json');
export const RAW = path.join(HERE, 'css-pairs-raw.json');
/* The node types the probe draws, a pick of Figma's own types (https://developers.figma.com/docs/plugins/api/nodes/); css-pairs.json records the same pick. */
export const PROBED_TYPES = ['FRAME', 'TEXT', 'COMPONENT'];

/* Each probed type's settable fields and the words figma-nodes.json says each takes. */
export function fieldsToProbe(nodes = JSON.parse(fs.readFileSync(NODES, 'utf8'))) {
  const out = {};
  for (const t of PROBED_TYPES) {
    const { props, readonly } = nodes.types[t];
    out[t] = props.filter((p) => !readonly.includes(p)).map((f) => ({ field: f, words: nodes.values[t]?.[f] ?? null }));
  }
  return { typings: nodes.typings, fields: out };
}

/* The plugin code, run in Figma over `spec` ({ TYPE: [{ field, words }] }). It chooses each value from the field's own
   current value and its word list: every word it does not hold, a number moved, a flag flipped, a name changed, an
   empty list given one paint or one effect, a list emptied. A field none of these fits is reported unset, never guessed. */
export function probeScript(spec = fieldsToProbe().fields) {
  return `
const SPEC = ${JSON.stringify(spec)};
const made = [];
const host = figma.createFrame(); made.push(host); host.name = 'css-pairs probe'; host.x = -100000; host.y = -100000;
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const read = async (n) => { try { return await n.getCSSAsync(); } catch (e) { return { __error: String(e) }; } };
const create = (t) => { const n = t === 'TEXT' ? figma.createText() : t === 'COMPONENT' ? figma.createComponent() : figma.createFrame(); made.push(n); if (t === 'TEXT') n.characters = 'Probe'; return n; };
const kid = () => { const k = figma.createText(); made.push(k); k.characters = 'Probe'; return k; };
function place(t, ctx) {
  if (ctx === 'child') { const p = figma.createFrame(); made.push(p); host.appendChild(p); p.layoutMode = 'HORIZONTAL'; const n = create(t); p.appendChild(n); return n; }
  const n = create(t); host.appendChild(n);
  if (ctx === 'auto') { n.layoutMode = 'HORIZONTAL'; n.appendChild(kid()); n.appendChild(kid()); }
  return n;
}
const paint = { type: 'SOLID', color: { r: 0.8, g: 0.1, b: 0.2 } };
const shadow = { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.5 }, offset: { x: 2, y: 3 }, radius: 4, spread: 1, visible: true, blendMode: 'NORMAL' };
function candidates(cur, words) {
  if (words) return words.filter((w) => w !== cur);
  if (typeof cur === 'boolean') return [!cur];
  if (typeof cur === 'number') return cur > 0 && cur <= 1 ? [cur / 2] : [cur + 8];
  if (typeof cur === 'string') return [cur + 'x'];
  if (Array.isArray(cur)) return cur.length ? [[]] : [[paint], [shadow]];
  if (cur && typeof cur === 'object' && typeof cur.value === 'number') return [{ ...cur, value: cur.value + 8, unit: cur.unit === 'AUTO' ? 'PIXELS' : cur.unit }];
  return [];
}
const diff = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();
const contexts = (t) => (t === 'TEXT' ? ['alone', 'child'] : ['alone', 'auto', 'child']);
const out = { apiVersion: figma.apiVersion, editorType: figma.editorType, fileKey: figma.fileKey, results: {} };
try {
  for (const [t, fields] of Object.entries(SPEC)) {
    out.results[t] = {};
    for (const { field, words } of fields) {
      const r = { css: {}, tried: 0, set: 0 };
      for (const ctx of contexts(t)) {
        let probe = place(t, ctx);
        for (const v of candidates(probe[field], words)) {
          r.tried++;
          const before = await read(probe);
          try { probe[field] = v; } catch (e) { r.refused = String(e).slice(0, 160); continue; }
          r.set++;
          const after = await read(probe);
          for (const k of diff(before, after)) { r.css[k] = r.css[k] || []; if (!r.css[k].includes(ctx)) r.css[k].push(ctx); }
          probe = place(t, ctx);
        }
      }
      out.results[t][field] = r;
    }
  }
} finally {
  out.removed = made.length;
  for (const n of made.slice().reverse()) if (!n.removed) n.remove();
  /* A node inside a removed one does not always say removed itself: it is left only if no node above it is. */
  const alive = (n) => { for (let x = n; x; x = x.parent) { if (x.removed) return false; if (x.type === 'PAGE') return true; } return false; };
  out.left = made.filter(alive).length;
}
const text = JSON.stringify(out.results); let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
out.sum = h.toString(16);
return out;`;
}

/* FNV-1a of a text, as the plugin code sums its answer. */
export function sum(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}

/* The probe's answers, one per node type, as one result: each must be the one Figma summed. */
export function joined(answers) {
  const result = { results: {}, left: 0 };
  for (const a of answers) {
    if (!a?.results || a.sum !== sum(JSON.stringify(a.results))) throw new Error('an answer is not the one Figma summed');
    Object.assign(result.results, a.results); result.left += a.left; result.apiVersion = a.apiVersion;
  }
  return result;
}

/* The stored file from a run's result: per node type, each field whose setting changed some CSS name, with those names and
   the contexts they changed in; the fields set that changed none; the fields Figma refused or the probe found no value for. */
export function pairsFile(result, { date, typings }) {
  if (!result?.results || result.left !== 0) throw new Error('a run that left nodes behind, or no result, is not recorded');
  const types = {};
  for (const [t, fields] of Object.entries(result.results)) {
    const pairs = {}, none = [], unset = {};
    for (const [f, r] of Object.entries(fields)) {
      const names = Object.keys(r.css).filter((k) => k !== '__error');
      if (names.length) pairs[f] = Object.fromEntries(names.sort().map((k) => [k, r.css[k]]));
      else if (r.set) none.push(f);
      else unset[f] = r.refused ?? (r.tried ? 'refused' : 'no value chosen from its current one');
    }
    types[t] = { pairs, none, unset };
  }
  const hash = createHash('sha256').update(JSON.stringify(types)).digest('hex').slice(0, 16);
  return {
    about: "Figma's own pairing of its fields with CSS names: each settable field figma-nodes.json gives the node type was set once on a fresh node (alone, as an auto-layout frame, as a child of one) and node.getCSSAsync() read before and after; `pairs` names the CSS properties whose value changed, and where. Never edited by hand: css-pairs.mjs --record writes it from a run in a scratch file.",
    heldBy: "tools/round-trip/test-css-pairs.mjs \"css-pairs.json is what the answers in css-pairs-raw.json make\"",
    probed: date, figmaApi: result.apiVersion, typings, hash, types,
  };
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const [flag, file] = process.argv.slice(2);
  const { fields, typings } = fieldsToProbe();
  if (flag === '--script' && fields[file]) process.stdout.write(probeScript({ [file]: fields[file] }));
  else if (flag === '--record' && file) {
    const answers = process.argv.slice(3).map((f) => { const raw = JSON.parse(fs.readFileSync(f, 'utf8')); return raw.result ?? raw; });
    let result;
    try { result = joined(answers); } catch (e) { console.error(`refused: ${e.message}`); process.exit(1); }
    const gone = PROBED_TYPES.filter((t) => Object.keys(result.results[t] ?? {}).length !== fields[t].length);
    if (gone.length) { console.error(`refused: ${gone.join(', ')} not run whole (--script <TYPE>)`); process.exit(1); }
    const out = pairsFile(result, { date: new Date().toISOString().slice(0, 10), typings });
    fs.writeFileSync(PAIRS, JSON.stringify(out, null, 1) + '\n');
    fs.writeFileSync(RAW, JSON.stringify({ about: "Figma's answers to css-pairs.mjs --script, whole, as the Desktop Bridge returned them; css-pairs.mjs --record wrote them and css-pairs.json from them, never a hand.", recorded: { by: 'tools/round-trip/css-pairs.mjs', on: new Date().toISOString().slice(0, 10), from: 'figma', checkedBy: 'tools/round-trip/test-css-pairs.mjs "css-pairs-raw.json holds one answer per probed type"' }, answers }, null, 1) + '\n');
    console.log(`css-pairs.json: ${Object.values(out.types).reduce((n, t) => n + Object.keys(t.pairs).length, 0)} fields paired, hash ${out.hash}`);
  } else { console.error('usage: css-pairs.mjs --script <FRAME|TEXT|COMPONENT> | --record <answer.json…>'); process.exit(2); }
}
