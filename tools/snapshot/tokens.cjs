/*
 * A token's value by name, in a mode, from a snapshot's collections.
 *
 * The spec names tokens (`Colour/Control/Neutral/base-rest`, `Heading/lg/size`) and the stored values are already
 * resolved, per collection and per mode. It holds no state, so two renders in two modes never share one.
 *
 * The collection: a binding is recorded by its variable's name, and beside it, where several collections hold that name,
 * the collection it is bound in (a layer's `collections`, `from` here: a name, or a list where one layer binds it from
 * two). A name several hold with none recorded is read only where they all give one value: Figma binds a variable of one
 * collection (Variable.variableCollectionId), and which is not known (toolkit-standard §D 15).
 *
 * The mode: the collection's own where it has the one asked (matched without case: a run says `dark`, the file says
 * `Dark`), else its default mode in Figma (`defaultMode`; its first where a snapshot predates it), as a primitives
 * collection with no Light or Dark is the same in both. A mode no collection has is no mode of this file: a token whose
 * modes differ is then unread. `mode` may be an object: a mode per collection by its name (a layer's recorded `modes`,
 * `5. Responsive type: Mobile`), its `default` for every other.
 */
const holds = (entry, name) => Object.values(entry.values || {}).some((vals) => vals && Object.hasOwn(vals, name));
const same = (values) => values.every((v) => JSON.stringify(v) === JSON.stringify(values[0]));

/** `{ value }`, or `{ unread: why }`: a name no collection holds, or one the snapshot does not settle. */
function readToken(snapshot, name, mode, from) {
  const all = Object.entries((snapshot && snapshot.collections) || {});
  const named = from === undefined ? null : [].concat(from);
  const holders = all.filter(([c, entry]) => (!named || named.includes(c)) && holds(entry, name));
  if (!holders.length) return { unread: named ? `${name}, which ${named.join(' and ')} does not hold` : `${name}, which no collection holds` };
  const byCollection = mode && typeof mode === 'object' ? mode : null;
  const modeOf = (entry, want) => (entry.modes || []).find((m) => m.toLowerCase() === want);
  const read = [];
  for (const [collection, entry] of holders) {
    const asked = (byCollection ? (Object.hasOwn(byCollection, collection) ? byCollection[collection] : byCollection.default) : mode) || '';
    const want = String(asked).toLowerCase(), modes = entry.modes || [], values = entry.values || {};
    const own = modeOf(entry, want);
    if (want && own === undefined && !all.some(([, e]) => modeOf(e, want) !== undefined) && !same(modes.map((m) => (values[m] || {})[name]))) {
      return { unread: `${name}, whose value differs by mode, and no collection has a mode named ${asked}` };
    }
    const vals = values[own ?? (modes.includes(entry.defaultMode) ? entry.defaultMode : modes[0])] || {};
    if (Object.hasOwn(vals, name)) read.push(vals[name]);
  }
  if (!read.length) return { unread: `${name}, which has no value in that mode` };
  return same(read) ? { value: read[0] } : { unread: `${name}, which ${holders.map(([c]) => c).join(' and ')} each hold with another value, and the layer's collection is not recorded` };
}
const valueOf = (snapshot, name, mode, from) => readToken(snapshot, name, mode, from).value;

module.exports = { valueOf, readToken };
