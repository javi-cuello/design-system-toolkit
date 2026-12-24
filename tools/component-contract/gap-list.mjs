/* What a drawing says it could not write, or took by less than an exact key: the kinds, the list a run keeps, and the line a
   closing message ends with. Its functions are written into the plugin code as text (to-figma.mjs), so they use nothing but
   each other. Tested by test-to-figma.mjs and test-screens.mjs. */

/* The kinds of gap a drawing says (toolkit-standard §D 15), each in one line; the three marked `assisted` are drawn by less
   than an exact key, so they are counted by rule and are no gap. A row's words are `missing`'s, as its readers take them;
   one marked `drawn` lost nothing, so it is never in `missing`, whose readers refuse or count a loss: it is in `taken`. */
export const GAP_KINDS = {
  unstated: { is: 'neither the contract nor the snapshot states it' },
  ambiguous: { is: 'several answer to what is stated, and which one is not' },
  unreached: { is: 'stated, and not found, not answered or not loaded in Figma' },
  refused: { is: 'Figma refused the write, or kept another value' },
  'no-figma-form': { is: 'Figma or its plugin API holds no such thing there' },
  unlinked: { is: 'drawn at its value, without the style it names' },
  kept: { is: 'the library holds it and the drawing states none: the update in place left it' },
  undrawn: { is: 'stated, and not in the drawing as stated: its layer is not there, was made again, or came out otherwise' },
  'by-name': { is: 'a variable bound by its name, its collection not reached or not stated', assisted: true },
  'lowest-id': { is: 'one of several copies of a variable in the file, taken by the lowest id', assisted: true },
  'by-place': { is: 'a layer taken by its place, or by its number among several of its name', assisted: true, drawn: true },
};
/* What a drawing, an update in place and a text's ranges could not write (`missing`): a Set of rows, each said with its kind
   (`say`) and every place it was met (`at`, the part being drawn unless handed in); `again` adds this place to the rows a
   test finds, false where it finds none. `unstated` is the rows still held in the one shape, { gaps: [{ at, kind, why }],
   assisted }, `at` the first place; a row met at more than one carries their `count` and `paths` (none for `unstated(false)`).
   A row taken back is in neither. `taken` is the rows of a kind marked `drawn`, [{ at, kind, why }] with `count` and `paths` as
   above, each layer said once and counted in `assisted`: a notice, no loss; `untake` takes back a layer lost after.
   Written into the plugin code. */
export function gapList(at = () => 'the drawing') {
  const missing = new Set(), said = new Map(), drawn = new Map(), places = new Set();
  missing.say = (kind, why, where = at()) => {
    if (!Object.prototype.hasOwnProperty.call(GAP_KINDS, kind)) throw new Error(`no gap kind ${kind}`);
    if (GAP_KINDS[kind].drawn) {
      // (one layer, one row: found again once a layer beside it was hidden, its words would count those anew)
      if (places.has(`${kind}\n${where}`)) return missing;
      places.add(`${kind}\n${where}`);
      const row = `${kind}\n${why}`;
      drawn.set(row, { kind, why, at: [...((drawn.get(row) || {}).at || []), where] });
      return missing;
    }
    if (!missing.has(why)) said.set(why, { at: new Set(), kind });
    said.get(why).at.add(where);
    return missing.add(why);
  };
  missing.again = (test) => { const rows = [...missing].filter((why) => test(String(why))); for (const why of rows) said.get(why).at.add(at()); return rows.length > 0; };
  // (a layer taken and then lost is drawn no more: its notice goes, the loss said in its place)
  missing.untake = (where) => { for (const [row, d] of [...drawn]) { const at = d.at.filter((x) => x !== where); if (at.length === d.at.length) continue; places.delete(`${d.kind}\n${where}`); if (at.length) drawn.set(row, { ...d, at }); else drawn.delete(row); } };
  missing.kindOf = (why) => said.get(why).kind;
  missing.taken = () => [...drawn.values()].map(({ why, kind, at: met }) => ({ at: met[0], kind, why, ...(met.length > 1 && { count: met.length, paths: met }) }));
  missing.unstated = (paths = true) => {
    const gaps = [], assisted = {};
    for (const { kind, at: met } of drawn.values()) assisted[kind] = (assisted[kind] || 0) + met.length;
    for (const why of missing) { const { at: met, kind } = said.get(why), all = [...met]; if (GAP_KINDS[kind].assisted) assisted[kind] = (assisted[kind] || 0) + 1; else gaps.push({ at: all[0], kind, why: String(why), ...(all.length > 1 && { count: all.length, ...(paths && { paths: all }) }) }); }
    return { gaps, assisted };
  };
  return missing;
}

/* The layers a drawing took by less than their own name (its result's `taken`), as its closing line ends with them, six rows and how
   many more, as what is missing is; none, ''. The result holds them all. */
export const takenSaid = (taken) => ((taken || []).length ? `; drawn, taken by less than its own name: ${taken.slice(0, 6).map((t) => `${t.why}${t.count ? ` (at ${t.count} places)` : ''}`).join(', ')}${taken.length > 6 ? ` (and ${taken.length - 6} more)` : ''}` : '');
/* How many layers those rows are: a row is its words, met at every place it was. */
export const takenCount = (taken) => (taken || []).reduce((n, t) => n + (t.count || 1), 0);
