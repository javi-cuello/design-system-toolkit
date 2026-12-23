/*
 * tools/component-contract/part-chains.mjs — where each part of a contract sits in the toolkit's own markup, for whoever
 * finds it there: the DOM oracle (oracle-dom.mjs) and the pairing of a page's elements (tools/parity/external.mjs).
 *
 * A file of its own, importing no writer: from-code reads a page through it, and its reading is current as long as the
 * code it runs through is (test-eval.mjs holds from-code's import closure to no drawer file).
 */
import { partSeg } from './to-code.mjs';

/* Each part's place in the markup: the `data-part` of every part above it and its own, as the generator names them
   (to-code's partSeg); below a placed component, by that component's own contract. A layer no element stands for
   (inside a placed component the library holds no contract for) is null. */
export function chainsOf(c, drawn, mainOf) {
  const memo = new Map();
  const chain = (id) => {
    if (memo.has(id)) return memo.get(id);
    let out = null;
    const segs = id.split('/');
    // the nearest placed component above it, among the drawn parts
    let at = null;
    for (let i = segs.length - 1; i > 0; i--) { const up = segs.slice(0, i).join('/'); if (drawn[up] && drawn[up].kind === 'instance') { at = up; break; } }
    if (!at) {
      const up = drawn[id] && drawn[id].parent && drawn[id].parent !== 'root' ? chain(drawn[id].parent) : [];
      out = up ? [...up, partSeg(c, id)] : null;
    } else {
      const main = mainOf(drawn[at].component, drawn[at].key), rel = id.slice(at.length + 1), base = chain(at);
      if (main && base) {
        // within the placed component, each of its own parts down to this one, as it names them
        const ids = rel.split('/').map((_, i, s) => s.slice(0, i + 1).join('/')).filter((k) => (main.anatomy || {})[k] || (main.variants || []).some((v) => (v.add || {})[k]));
        out = ids.length && ids[ids.length - 1] === rel ? [...base, ...ids.map((k) => partSeg(main, k))] : null;
      }
    }
    memo.set(id, out);
    return out;
  };
  return Object.fromEntries(Object.keys(drawn).filter((id) => id !== 'root').map((id) => [id, chain(id)]));
}
