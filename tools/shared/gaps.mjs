/*
 * What a script's source did not say (toolkit-standard §D 15), kept by kind and place so a part placed in every variant is said once.
 *
 *   gapList() → { gap(at, kind, why): keeps one, all(): every one kept, each { at, kind, why } }
 */
export function gapList() {
  const kept = new Map();
  return { gap: (at, kind, why) => { kept.set(kind + ' ' + at, { at, kind, why }); }, all: () => [...kept.values()] };
}
