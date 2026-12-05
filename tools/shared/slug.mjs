/* A name as one kebab-case slug, the one every reader names a thing by (a component's folder, a token's path segment, a
   prop's value id, a layer's selector word): letters, marks and digits of any script (\p{L}, \p{Mn}\p{Mc}, \p{N}) lowercased, every
   run of anything else one hyphen, none at either end. An ASCII name slugs byte for byte as it always did, so stored
   contracts and token names keep theirs; a name in another script keeps its letters, where it once collapsed to nothing
   or onto a sibling's slug. No imports: the contract editor's page loads it too (serve.mjs); a name that slugs to
   nothing is said once (console.warn). `camel` first splits a lower-then-upper pair (`fooBar` foo-bar), as token names
   are split; only that pair, so a run of capitals stays one word (`HTMLButton` htmlbutton, `iOSApp` i-osapp), as it
   always did. Tested by test-slug.mjs. */
// (a variation selector is a mark too, and an emoji's: `⛔️ Deprecated` slugs as `deprecated`, as it did; so is an
// enclosing mark, a keycap's)
export const SEP = /(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[\uFE00-\uFE0F\u{E0100}-\u{E01EF}])+/gu;
// (composed first, so a letter typed as base and mark slugs as the composed one; a zero-width joiner or non-joiner
// shapes a word and splits nothing, so it goes, never a hyphen)
const JOINERS = /[\u200C\u200D]/g;
const said = new Set();
/* A name as the slug reads it before anything else: composed, its joiners gone (dtcg.js reads its leading minus so). */
export const composed = (s) => String(s).normalize('NFC').replace(JOINERS, '');
export function slug(s, { camel = false } = {}) {
  const n = composed(s);
  const t = camel ? n.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1-$2') : n;
  const out = t.toLowerCase().replace(SEP, '-').replace(/^-+|-+$/g, '');
  // a name with nothing to name it by is said, once: its slug is empty, and two such collide
  if (!out && String(s).trim() && !said.has(String(s))) { said.add(String(s)); console.warn(`slug: "${s}" has no letter or digit, so its slug is empty`); }
  return out;
}
