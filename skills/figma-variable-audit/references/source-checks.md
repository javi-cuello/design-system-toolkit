# Checks in the source library

Three checks that run in the **source library**, not the consumer. [SKILL.md](../SKILL.md) says when to run them. None rewrites anything without asking.

## Descriptions

A description that names another variable, such as `Aliases → Palette/Amber/3`, is a link written in prose. Nothing updates it. Repoint the alias or rename the target, and the text goes on reading as true.

`scripts/descriptions.js`, run with nothing prepended **in the source library**, compares every such name against the file.

| Finding | Means |
|---|---|
| `missing` | the name is no longer a variable |
| `target` | the name is in a collection the variable aliases, but is not what it aliases |

- It reads only slash paths whose first segment is one of the file's top-level groups. A relative name in prose (`Neutral/primary`) is not taken as a claim.
- It leaves alone names in collections the variable does not alias, since a description may mention a namesake.
- It returns `measures.mentions` beside the findings. A zero with no mentions read is a probe that saw nothing, not a clean library.

Report the findings as a table: variable · what the text names · what it aliases. Which side is wrong is the maintainer's call, so nothing is rewritten without asking. It runs in node: `node tests/test-descriptions.mjs`.

## Extensions

`scripts/extensions.js` runs in the **source library**, with one line prepended: `const BRAND_GROUP = <tokens.brandGroup from the library's settings, as JSON>;`.

Figma's extended collections make a brand a collection rather than a mode. The parent holds the tokens, and an extension overrides what differs. Three things then go wrong without a symptom.

| Finding | What it means |
|---|---|
| `inherits` | the parent's value aliases a brand ramp and the extension does not override it, so that brand renders **the parent's** brand colour: plausible-looking and wrong |
| `foreign` | an override points at a ramp of another brand than the rest of this extension's overrides |
| `partial` | an override sets some of the collection's modes and not others; the unset ones fall back to the parent silently |

- **Which brand an extension is** comes from the values its overrides point at, never from the collection's name, which is free text.
- **The brand a ramp belongs to** is the path segment under the library's `brandGroup` setting (`<brandGroup>/<brand>/...`).
- A library that records no `brandGroup` gets no brand findings rather than invented ones.
- A token the parent backs with a shared palette colour is nobody's to override, so it is never reported.

**Why `inherits` matters more as brands are added:** the parent sits on one brand's ramps. Every other brand must then override every brand-backed token. Any token added to the parent later arrives wearing the parent's colour in all of them.

It runs in node: `node tests/test-extensions.mjs`.

## Copies

A copy is another library's variable whose property a different variable already holds. Both have the same values in every mode. The holder is this library's own variable, else the first stored of the other libraries'. A second spelling of one name inside a single collection counts too.

The token build writes the property once, for its holder, and lists the copy in its report (code-standard rule 52). A component bound to the copy points at a variable no code writes.

Run `node scripts/copies.mjs <project>/figma-design-system/snapshot`. It reads the stored tokens and every stored component, its icons' colours included. It prints one JSON line per component and copy, then the counts.

The last line also says what was not checked. It counts the components that store no collection for any binding, and names each collection left out for having no modes. Re-read the file for a new snapshot before calling such a library clean.

What counts as a copy comes from the build's own dedupe, never from names that look alike. A copy at another value in any mode is its own token, and no finding. Two collections of this library that share a property are not looked at.

A binding stored with no collection is not reported. That is a name only one collection holds, or a component set's own frame. An older snapshot stores none at all, and the last line counts its components.

Report it as a library finding: component · the copy · its holder · the fix.

`rebind` is to bind the holder instead. `update the library` means both have one key: the file holds one variable from two versions of its library. Either is the maintainer's call.
