/*
 * A token's value by name, in a mode, from a snapshot's collections.
 *
 * The spec names tokens (`Colour/Control/Neutral/base-rest`, `Heading/lg/size`)
 * and the stored values are already resolved, per collection and per mode. A
 * name lives in one collection; the mode is the collection's own where it has
 * that mode (matched without case: a run says `dark`, the file says `Dark`),
 * else its default mode in Figma (`defaultMode`; its first where a snapshot
 * predates it) — a primitives collection has no Light or Dark and is the
 * same in both. It holds no state, so two renders in two modes never share one.
 * `mode` may be an object: a mode per collection by its name (a layer's recorded
 * `modes`, `5. Responsive type: Mobile`), its `default` for every other.
 *
 * Three readers had written this separately (two parity loops and the docs),
 * one of them from convenience keys a single project's plugin build produced.
 */
function valueOf(snapshot, name, mode) {
  const byCollection = mode && typeof mode === 'object' ? mode : null;
  for (const [collection, entry] of Object.entries((snapshot && snapshot.collections) || {})) {
    const want = String((byCollection ? (Object.hasOwn(byCollection, collection) ? byCollection[collection] : byCollection.default) : mode) || '').toLowerCase();
    const modes = entry.modes || [];
    const m = modes.find((x) => x.toLowerCase() === want) || (modes.includes(entry.defaultMode) ? entry.defaultMode : modes[0]);
    const vals = (entry.values || {})[m] || {};
    if (Object.hasOwn(vals, name)) return vals[name];
  }
  return undefined;
}

module.exports = { valueOf };
