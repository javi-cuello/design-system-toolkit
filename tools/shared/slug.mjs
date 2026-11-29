/* A name as one kebab-case slug, the one every reader names a thing by (a component's folder, a token's path segment, a
   prop's value id, a layer's selector word): letters, marks and digits of any script (\p{L}, \p{Mn}\p{Mc}, \p{N}) lowercased, every
   run of anything else one hyphen, none at either end. An ASCII name slugs byte for byte as it always did, so stored
   contracts and token names keep theirs; a name in another script keeps its letters, where it once collapsed to nothing
   or onto a sibling's slug. Pure, no imports: the contract editor's page loads it too (serve.mjs). `camel` first splits
   a lower-then-upper pair (`fooBar` foo-bar), as token names are split. Tested by test-slug.mjs. */
// (a variation selector is a mark too, and an emoji's: `⛔️ Deprecated` slugs as `deprecated`, as it did; so is an
// enclosing mark, a keycap's)
const SEP = /(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[\uFE00-\uFE0F\u{E0100}-\u{E01EF}])+/gu;
export function slug(s, { camel = false } = {}) {
  const t = camel ? String(s).replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1-$2') : String(s);
  return t.toLowerCase().replace(SEP, '-').replace(/^-+|-+$/g, '');
}
