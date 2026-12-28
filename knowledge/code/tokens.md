# Tokens and theming in code

How design tokens reach a stylesheet and how themes and modes switch them: the three tiers, component token names worked through, a generated token layer that keeps its references, custom properties against Sass variables, themes and modes, what not to tokenise, literals with reasons, the disabled opacity, motion, spacing and radius tokens, control sizes (height and width tokens) and density. It serves code-standard rules 22, 23 and 51–54 and code-standard rule 62, and the design-standard principles *consistent, not uniform* (one value, one name, in both tools) and *for everyone, in any context* (the reader's scheme and font size are honoured). The design side of the same decisions is [visual: theming and dark mode](../ui/design/visual.md#theming-and-dark-mode), [density modes](../ui/design/visual.md#density-modes) and [motion](../ui/design/visual.md#motion); reading a design file into code is [figma-handoff.md](figma-handoff.md)'s; how layers and custom properties behave in general is [css-architecture.md](css-architecture.md)'s. How shipping systems name their tokens, slot by slot, and which naming choices lasted is [token-taxonomy.md](token-taxonomy.md)'s.

## Three tiers

**What good looks like**
- [strong] **A value is named once and a use is named once:** shipping systems keep two tiers (Fluent, GOV.UK), three (Primer, Spectrum, Material) or four (Ant Design), and all separate a value from a use; shadcn/ui, writing values into its semantic variables, is the exception ([Ant Design, customize theme](https://ant.design/docs/react/customize-theme); [Spectrum, design tokens](https://spectrum.adobe.com/page/design-tokens/); [Material Web theming](https://github.com/material-components/material-web/blob/main/docs/theming/README.md); [shadcn/ui theming](https://ui.shadcn.com/docs/theming)).
- [moderate] **Components consume semantic tokens only.** A primitive in a component stylesheet is the defect: it is how a system ends up with fourteen greys and no way to theme any of them.
- [moderate] A component tier exists only where a component exposes a knob a caller or a variant re-points; the override itself is a custom property (code-standard rule 38). The systems that ship the tier tie it to restyling from outside the component: Fluent's proposed control tokens for changes that must not affect related components ([Fluent extended tokens RFC](https://github.com/microsoft/fluentui/blob/master/docs/react-v9/contributing/rfcs/react-components/convergence/extended-design-tokens.md)), Ant Design's so one component changes without the others ([Ant Design, customize theme](https://ant.design/docs/react/customize-theme)).
- [moderate] The tier's cost is volume: Spectrum, which shipped it widely, is cutting it, and Fluent declined a full one: spectrum-tokens 14.3.0 (2026-03-25) deprecated 540 component-specific spacing tokens for about 100 semantic ones, citing excessive token volume ([spectrum-tokens changelog](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/CHANGELOG.md)); Fluent rejected adding every component's tokens to the theme as tens of thousands of CSS variables, while noting it never measured the cost ([Fluent theme tokens RFC](https://github.com/microsoft/fluentui/blob/master/docs/react-v9/contributing/rfcs/react-components/convergence/theme-tokens.md)); Material Web ships about 5,259 component declarations against 807 system ones (counted in [`tokens/versions/latest`](https://github.com/material-components/material-web/tree/main/tokens/versions/latest/sass), 2026-11-18).
- [moderate] A use only one component has is a semantic token named for it, not a component tier: Atlassian ships no component tier yet has `color.skeleton` and `color.blanket` ([`@atlaskit/tokens` 20.14.0 token names](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.14.0/dist/es2019/artifacts/token-names.js)); Polaris names `--p-color-input-bg-surface` inside its one semantic set ([Polaris v11 to v12 migration](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/version-guides/migrating-from-v11-to-v12.mdx)).
- [required] Token names are code-standard rule 52's, so a designer and an engineer search for the same word.

**How**

```
primitive   --blue-500: oklch(…);                       a value; names nothing about use
semantic    --colour-text-link: var(--blue-500);        a decision; names the use
component   --button-bg: var(--colour-action-primary);  a knob
```

- [contested] **Whether the colour palette is hidden from product code.** Polaris v11 made its palette private after an audit found 22 different greys ([Polaris v11 colour](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/previous-releases/version-11-color.mdx)); Primer 8.0.0 ships no base-colour CSS ([8.0.0 light theme](https://cdn.jsdelivr.net/npm/@primer/primitives@8.0.0/dist/css/functional/themes/light.css)); Atlassian's public set has 447 `color.*` names and no palette steps ([`@atlaskit/tokens` 20.14.0 token names](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.14.0/dist/es2019/artifacts/token-names.js)). Carbon (`@carbon/colors`, [README](https://cdn.jsdelivr.net/npm/@carbon/colors/README.md)), Radix (`--blue-9`, [Radix Themes colour](https://www.radix-ui.com/themes/docs/theme/color)) and GOV.UK (`govuk-colour()`, kept in v6 beside new functional-colour custom properties, [v6.0.0 release](https://github.com/alphagov/govuk-frontend/releases/tag/v6.0.0)) keep theirs public. Polaris v12 leaves its space primitives usable anywhere ([Polaris v12](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/previous-releases/version-12.mdx)); spacing is in [Spacing tokens](#spacing-tokens).
- [strong] **A semantic name says the job.** Primer v8 put the property in every functional token so it is clear where it is used ([v8 migration guide](https://github.com/primer/primitives/blob/main/docs/storybook/stories/Migration/v8/Guide.mdx)); Carbon v11 renamed numbered tokens for their usage (`ui-01` → `layer-01`, where the number now counts nesting depth; `text-01` → `text-primary`) ([Carbon v11 migration](https://github.com/carbon-design-system/carbon/blob/main/docs/migration/v11.md)); Polaris v12 regrouped `bg` by job into `bg-surface` and `bg-fill` ([v12 colour codemod](https://github.com/Shopify/polaris/blob/main/polaris-migrator/src/migrations/v12-styles-replace-custom-property-color/transform.ts)). Three systems with no shared lineage moved the same way.
- [moderate] A token that does two jobs is split: Primer v8 split `color-accent-emphasis` into `bgColor-accent-emphasis` and `borderColor-accent-emphasis` ([v8 token map](https://github.com/primer/primitives/blob/main/docs/storybook/stories/Migration/v8/DeprecatedPrimitiveTokensMap.json)); Carbon v11 split `hover-ui` into `background-hover`, `layer-hover-01` and `field-hover-01` ([Carbon v11 migration](https://github.com/carbon-design-system/carbon/blob/main/docs/migration/v11.md)).
- [moderate] Semantic segments read property, role, emphasis, state: Atlassian `color.background.brand.bold.hovered` ([Atlassian, design tokens](https://atlassian.design/foundations/tokens/design-tokens)), Polaris `--p-color-bg-fill-brand-hover` ([Polaris colour tokens](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/design/colors/color-tokens.mdx)), Primer `bgColor-accent-emphasis` ([Primer, token names](https://primer.style/product/primitives/token-names/)). Ant Design (`colorPrimaryBgHover`) and Material (`on-primary-container`) put the role first, which suits a palette generated from one seed; TDesign mixes both orders ([TDesign light theme](https://github.com/Tencent/tdesign-common/blob/develop/style/web/theme/_light.less)).
- [moderate] A token family that is not a use (chart series, fixed white and black, identity fills) is named for its job in a group of its own: Atlassian `color.chart.*` (100 tokens, [token names](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.14.0/dist/es2019/artifacts/token-names.js)), Primer's [`data-vis` functional file](https://github.com/primer/primitives/blob/main/src/tokens/functional/color/data-vis.json5), shadcn/ui `--chart-1`…`--chart-5` ([shadcn/ui theming](https://ui.shadcn.com/docs/theming)) and Polaris `--p-color-avatar-one-bg-fill` ([v11 to v12 migration](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/version-guides/migrating-from-v11-to-v12.mdx)).
- [required] A token name holds no `.`, `{` or `}` and does not start with `$` ([DTCG Format Module 2025.10 §5.1.1](https://www.designtokens.org/tr/2025.10/format/); Figma bans the same three, [variables REST API](https://developers.figma.com/docs/rest-api/variables-endpoints/)).
- [strong] Two names never differ by case alone: CSS and DTCG keep them apart, but a kebab or camel transform merges them ([Tokens Studio, token names](https://docs.tokens.studio/manage-tokens/token-names)).
- [moderate] Primer's three tiers match the sketch above: base tokens "map directly to a raw value", functional tokens "represent global UI patterns", and component tokens "should only be used in component CSS" ([Primer, token names](https://primer.style/product/primitives/token-names/)).
- [required] The component tier is an indirection point: `--button-bg` lets a variant re-point one property without a new selector (code-standard rule 38); it is added when a component needs a knob, not because the tier exists.
- [moderate] **Fixed colours are named apart from the themed ones.** Spectrum's palette keeps `white`, `black`, `transparent-black-*`, `transparent-white-*` and a few `static-*` hue steps with one value, in the same file as hue steps that carry a value per theme ([spectrum-tokens 13.0.0 `color-palette.json`](https://cdn.jsdelivr.net/npm/@adobe/spectrum-tokens@13.0.0/src/color-palette.json)); Radix ships `black-a` and `white-a`, identical in light and dark, as files of their own beside its themed scales ([Radix Colors](https://cdn.jsdelivr.net/npm/@radix-ui/colors@3.0.0/black-alpha.css)). Primer has no fixed tier: every primitive collection in its Figma export has one mode, one collection per theme (`base/color/light`, `base/color/dark`), and only the semantic `mode` collection switches ([Primer `dist/figma/figma.json`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/figma.json)). Spectrum mixes fixed and themed values in one set; Radix separates them; Primer has none.
- [moderate] **White and black do not flip.** Spectrum's `white` and `black` are fixed; Primer's `base/color/black` is a dark ink in both themes (`#1f2328` in [light](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/scales/light.json), `#010409` in [dark](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/scales/dark.json)) and its `fgColor-onEmphasis` is `#ffffff` in both ([`light.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/themes/light.css), [`dark.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/themes/dark.css)). A colour that inverts with the mode is a semantic role (an `inverse`).
- [weak] Where the design file hides primitives from publishing, a component physically cannot bind one there; the code holds the same line by convention and by review.
- [weak] Hiding has a price outside the library: `hiddenFromPublishing` is absolute, so a hidden variable cannot be imported by key from any consuming file, and a file outside the source (a separate documentation file above all) can only reproduce those values as static copies, refreshed by regeneration. A project that documents outside its library decides this deliberately. One documentation run into a separate file reached a hidden tier only partly through published aliases (61 of 106) and fell back to static fills for the whole page (toolkit run, figma-standard rule 24).
- [required] Component token names are figma-standard rule 49's ([worked through below](#component-token-names-worked-through)) and code-standard rule 52's: `Component/Avatar/Container/background-photo` is `--component-avatar-container-background-photo`; a brand is not a segment, it re-points the same name.

**Cases**
- A button's sheet reads `var(--palette-blue-9)` → re-point it to the semantic token the design binds; the primitive will not follow a theme or a brand change.
- A chart needs seven series colours the semantic tier has no slot for → a project may rule that a data-visualisation collection is bound directly; it is a stated exception in its context document, not a precedent.
- A variant needs a different background → set `--button-bg` under the variant's attribute; no second rule at the component's selector.
- A token reads `--progress-background-bar` → `--component-progress-bar-background`: the layer comes before the property, so every token that paints the bar sorts together.

**Accessibility**
- [required] Contrast is decided once, at the semantic pairing, and inherited by every component that uses the pair: WCAG 2.2 1.4.3 Contrast (Minimum), 1.4.11 Non-text Contrast.

**Check**
- *Script:* `tools/css-lint/lint.mjs` *literal is a token* (code-standard rules 22 and 46) catches a literal equal to a token; could flag a primitive-tier `var()` in a component sheet.
- *Judgement:* Does each `var()` in a component name a use or a value?

**Sources:** [Primer, token names](https://primer.style/product/primitives/token-names/); [DTCG Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/) (defines references and groups, no tiers); the systems cited above, opened 2026-11-18. Shipping systems keep two tiers (Fluent, GOV.UK), three (Primer, Spectrum, Material) or four (Ant Design's seed, map, alias and component); all but shadcn/ui separate a named value from a named use. The component tier as a knob is code-standard rule 38. How shipping systems name the slots inside each tier is [token-taxonomy.md](token-taxonomy.md)'s.

## Component token names, worked through

The name's shape is figma-standard rule 49's.

**What good looks like**
- [moderate] Shipping component tokens mix aliases and literals: Primer 11.10.0 has `--button-primary-bgColor-rest: var(--bgColor-success-emphasis)` beside `--button-primary-bgColor-hover: #1c8139` ([light theme](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/themes/light.css)); Material's filled button aliases `md-sys-color.$primary` for its colour and sets `$container-height: 40px` ([source](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/latest/sass/_md-comp-filled-button.scss)); 307 of Spectrum's 790 live component tokens hold literal pixels, such as `accordion-minimum-width: 200px` ([spectrum-tokens `accordion.json`](https://github.com/adobe/spectrum-design-data/blob/main/packages/tokens/src/accordion.json), counted 2026-11-18). figma-standard rule 49 departs: every component token aliases a semantic token, so a theme or brand reaches it.
- [weak] A brand re-points the same name and never adds one. In Figma the mechanism enforces it: an extended collection can override values only, and cannot add variables or modes ([Figma, extended collections](https://help.figma.com/hc/en-us/articles/36346281624471)).
- [weak] The Figma path, the custom property and the selector that reads it can each be derived from the other two (beyond code-standard rule 52).

**How**

An illustrative Button, built to show the whole taxonomy at once: axes `Appearance=Primary/Outline`, `Feedback=None/Danger`, `State=Rest/Hover/Press/Focus`, layers `Container`, `Label`, `Icon`. Most buttons need none of this tier (see *Three tiers*); the example earns it with a second brand whose primary button differs from its other controls.

```
Figma, 05. Semantic - Brand, group Component/Button     aliases (Light and Dark)
Component/Button/Container/background-primary-rest           Colour/Control/Brand/emphasis-rest
Component/Button/Container/background-primary-hover          Colour/Control/Brand/emphasis-hover
Component/Button/Container/background-primary-press          Colour/Control/Brand/emphasis-press
Component/Button/Container/background-primary-danger-rest    Colour/Control/Danger/emphasis-rest
Component/Button/Container/background-primary-danger-hover   Colour/Control/Danger/emphasis-hover
Component/Button/Container/border-outline-rest               Colour/Border/Neutral/default
Component/Button/Container/border-focus                      Colour/Focus/Brand/default
Component/Button/Label/text-primary                          Colour/Text/Brand/on-emphasis
Component/Button/Label/text-outline                          Colour/Text/Neutral/default
Component/Button/Icon/icon-primary                           Colour/Icon/Brand/on-emphasis

Brand C extension, same names, overridden per mode
Component/Button/Container/background-primary-rest   Light → Colour/Background/Brand/emphasis
                                                     Dark  → Colour/Background/Brand/emphasis
```

- [moderate] Shipping component tokens put the variant right after the component and the state last: Fluent's written order is component, variant, part, property, modifier ([Fluent extended tokens RFC](https://github.com/microsoft/fluentui/blob/master/docs/react-v9/contributing/rfcs/react-components/convergence/extended-design-tokens.md)); Primer writes `button-primary-bgColor-hover`; SLDS `--slds-c-button-brand-color-background-hover` ([styling hooks table](https://raw.githubusercontent.com/salesforce-ux/design-system/main/shared/components/StylingHooksTable.jsx)); Material Web folds the variant into the component name and alone moves the state before the part ([Material Web theming](https://github.com/material-components/material-web/blob/main/docs/theming/README.md)). figma-standard rule 49 departs: it puts the variant on the leaf, so all of a layer's tokens sort together. Moderate, not strong: Fluent's order is an RFC and SLDS's hooks are unsupported in its newer UI.
- [strong] The segments, read left to right: `Button` the component; `Container`, `Label`, `Icon` the layer painted; then the leaf: the property (`background`, `border`, `text`, `icon`), the variant values in axis order (`primary`, `danger`), and the state (`hover`), lowercase and hyphenated like the semantic leaves.
- [weak] What the names leave out: a state on `text-primary`, because the label does not change with state; `none`, the default `Feedback`, which is the absence of a modifier; `primary` on `border-focus`, because every role draws the same ring; and the brand, which lives in the extension.
- [moderate] All of a layer's tokens sort together: every fill the container can take, whatever the role, feedback or state, sits under `Component/Button/Container/`.
- [required] The generated layer, by code-standard rules 52 and 53:

```css
:root {
  --component-button-container-background-primary-rest: var(--colour-control-brand-emphasis-rest);
  --component-button-container-background-primary-hover: var(--colour-control-brand-emphasis-hover);
  --component-button-container-background-primary-danger-rest: var(--colour-control-danger-emphasis-rest);
  --component-button-container-border-focus: var(--colour-focus-brand-default);
  --component-button-label-text-primary: var(--colour-text-brand-on-emphasis);
}
[data-brand="brand-c"] {
  --component-button-container-background-primary-rest: var(--colour-background-brand-emphasis);
}
```

- [weak] The component reads only its own tier, and each selector maps to one variant value and one state:

```css
.button[data-role="primary"] {
  background: var(--component-button-container-background-primary-rest);
  color: var(--component-button-label-text-primary);
}
.button[data-role="primary"]:hover { background: var(--component-button-container-background-primary-hover); }
.button[data-role="primary"][data-feedback="danger"] { background: var(--component-button-container-background-primary-danger-rest); }
.button:focus-visible { outline-color: var(--component-button-container-border-focus); }
```

**Cases**
- A token named `Button/Background/primary` → `Component/Button/Container/background-primary-rest`: the layer before the property, the variant and state after it.
- A variant called `Type=Photo` with a token `Avatar/With image/background` → `Component/Avatar/Container/background-photo`: the variant is a modifier spelt as the file spells it, not a path segment that splits the container's fills into two groups.
- A dot painted differently only in `Status=Current` → `Component/Progress indicator/Dot/background-current`, beside the dot's other fills.
- A brand needs a different primary button → override `Component/Button/Container/background-primary-rest` in that brand's extension; `Component/Button/Brand C/…` would make every component choose between brands.
- A brand override points at a palette step that a semantic token already resolves to in that mode → bind the semantic token; it follows the next re-tune of the brand and the step does not.
- One element, painted the same everywhere → `Component/Sidebar/Indicator/background`, with no modifier.
- A layer only one variant has → `Component/Avatar/Icon/icon`: the layer names it, so the variant adds nothing.
- A state alone → `Component/Tabs/Indicator/background-hover`.
- A nested part → its last word as the element (figma-standard rule 9): `Component/Date picker/Day/background-selected`.
- Gradient stops → `Component/Chat layer/Container/background-start` and `…/background-end`.
- Sizing shared by a family, in a collection that holds only component tokens → `Input/Field/width-default`, the `Component/` prefix dropped.

**Accessibility**
- [required] Contrast is measured on the pair the component draws, per brand and mode: `text-primary` against `background-primary-rest`, `-hover` and `-press` (WCAG 2.2 1.4.3), and the focus border against the surface around the button (2.4.7, 1.4.11).

**Check**
- *Script:* figma-standard rule 49 is reviewed, not scripted; `tools/css-lint/lint.mjs` could flag a component sheet reading another component's tier.
- *Judgement:* can each token be read back as one layer of the component, with its modifiers naming variant values the file has, and does each brand override name a semantic token?

**Sources:** [Curtis, Naming tokens in design systems](https://nathanacurtis.substack.com/p/naming-tokens-in-design-systems-9e86c7444676) (object, then base, then modifiers last); [Spectrum, taxonomy](https://opensource.adobe.com/spectrum-design-data/spec/taxonomy/) (anatomy, object, property, state last); [SLDS, styling hooks](https://v1.lightningdesignsystem.com/platforms/lightning/styling-hooks). [Material Web, theming](https://github.com/material-components/material-web/blob/main/docs/theming/README.md) puts a state before the element (`--md-filled-button-hover-label-text-color`), the counter-example.

## Generated, never hand-written

Token stylesheets are code-standard rule 51's (toolkit-standard §D 23), and the committed output and its check code-standard rule 23's.

**What good looks like**
- [required] A wrong token is fixed in the design file (code-standard rule 23).

**How**
- [weak] The pipeline: the design file's snapshot becomes DTCG files in `dtcg/` (one folder per collection, one file per mode), and Style Dictionary writes the stylesheets through `tools/tokens/build.mjs`, which `tools/tokens/build-tokens.mjs` implements. A repo's `bin/tokens` calls it and nothing else; `bin/tokens --check` regenerates beside and diffs.
- [weak] Three files come out: `_tokens.scss` (the custom properties), `_breakpoints.scss` (`$sm` … `$xl` and `@mixin from`) and `_text-styles.scss` (`@mixin text-style($name)`).
- [required] A typography token is code-standard rule 54's, applied here with `@include ts.text-style(body-md)`; reading them off the design's text styles is [figma-handoff: text styles to type tokens](figma-handoff.md#text-styles-to-type-tokens).
- [required] Beside code-standard rule 52's collision, the build also fails on an alias pointing at nothing and on a responsive mode with no breakpoint to switch at.

**Cases**
- A colour is wrong in one theme and someone edits `_tokens.scss` → revert, fix the variable in the design file, regenerate; a hand fix survives until the next export and then vanishes, so the bug comes back.
- A second project wants px type and dark on `:root` → it has nowhere to say so (code-standard rule 55); the build's conventions are the house's, and the project supplies only where files live.
- `Position/-1` and `Position/1` would both become `--effect-position-1` → the build spells the sign `minus-` and refuses any remaining collision (code-standard rule 52).

**Accessibility**
- [required] Rem lengths (code-standard rule 54) serve WCAG 2.2 [1.4.4 Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html).

**Check**
- *Script:* `tools/tokens/check.mjs`: the files are the build's (code-standard rule 23), `bin/tokens` calls the build (code-standard rule 51), and a `var()` or `text-style()` that names nothing fails.
- *Judgement:* Did this change touch a generated file by hand?

**Sources:** [Style Dictionary formats](https://styledictionary.com/reference/hooks/formats/); [DTCG Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/), which states itself "considered stable". The sources agree.

## References kept

References in the output are code-standard rule 53's.

**What good looks like**
- [required] Every alias follows a re-pointed tier (code-standard rule 53).

**How**
- [required] DTCG writes an alias as `{group.token}`, which "always resolves to the `$value` property of the target token", and tools keep references until a value is needed ([DTCG 2025.10](https://www.designtokens.org/tr/2025.10/format/)).
- [weak] Style Dictionary's `outputReferences: true` writes `--color-danger: var(--color-red);` instead of the hex, "useful for outputting themeable and dynamic code" ([Style Dictionary formats](https://styledictionary.com/reference/hooks/formats/)). The token build sets it.
- [weak] Caveats from the same page: a reference to a filtered-out token, or a transitively transformed one, cannot be kept; the build resolves those, and they are the places a mode will not follow.

```css
:root { --blue-9: oklch(0.55 0.18 257); --colour-action: var(--blue-9); }
[data-theme="dark"] { --blue-9: oklch(0.70 0.15 257); }
```

**Cases**
- An export flattens aliases to values → the semantic tier is gone silently: dark mode must restate every semantic token, and a primitive change no longer reaches them. Keep references.
- A token reads `var(--nothing)` after a rename → it fails silently ([css-architecture: custom properties](css-architecture.md#custom-properties) says how); the token build fails on the dangling alias, and `tools/tokens/check.mjs` catches a hand-written one.

**Accessibility**
- [required] No criterion bears directly; a flattened alias that misses a theme can leave one pair below contrast in one mode (WCAG 2.2 1.4.3).

**Check**
- *Script:* `tools/tokens/check.mjs` proves the files are the build's, which writes references.
- *Judgement:* If one primitive changed, would every token meant to follow it follow?

**Sources:** DTCG and Style Dictionary as linked. The sources agree.

## Custom properties or Sass variables

Design tokens as custom properties and build-time inputs (breakpoint widths, a mixin's configuration, maths inputs) as Sass variables are code-standard rules 52 and 54's.

**What good looks like**
- [moderate] The values that change at a breakpoint are custom properties re-pointed inside one breakpoint block.

**How**
- [moderate] One question decides it: **does the value need to change after the stylesheet is compiled?** Theme, breakpoint, container, state or script: custom property. Build time only: Sass variable.
- [required] Breakpoints go wrong in both directions. `@media (min-width: var(--bp-md))` **does not work**, because custom properties are not allowed in media conditions, so breakpoints are Sass variables (code-standard rule 54). The values that change *at* a breakpoint are custom properties, so the block re-points a token rather than restating a rule:

```scss
:root { --gap: 1rem; }
@include bp.from(bp.$md) { :root { --gap: 2rem; } } // one place, everything follows
```

**Cases**
- A theme colour stored as `$brand` → a custom property; a Sass variable cannot change with `data-theme` and cannot be read by script.
- A breakpoint stored as `--bp-md` and used in `@media` → the query is invalid and never matches; use `bp.$md`.
- Five components each restate their padding at `md` → re-point one spacing token at `md`; the components follow.

**Accessibility**
- [required] Breakpoints in rem follow zoom and text size: WCAG 2.2 1.4.10 Reflow, 1.4.4 Resize Text. Breakpoint strategy is [responsive.md](responsive.md)'s.

**Check**
- *Script:* could flag `var()` inside a media condition and a Sass variable holding a colour.
- *Judgement:* Does this value ever need to differ on the same compiled page?

**Sources:** [MDN, Using custom properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties); [Sass `@use`](https://sass-lang.com/documentation/at-rules/use/). The sources agree.

## Themes and modes

Native controls, scrollbars and the canvas are code-standard rule 16's.

**What good looks like**
- [required] Themes and modes: code-standard rule 53, written by the build; no component sheet carries a theme of its own.
- [moderate] The page never paints in the wrong theme first.

**How**
- [required] **The pattern** is code-standard rule 53's, and the build writes it; nothing here restates it. A component reads `var(--surface)` and the mode re-points it.
- [required] **`prefers-color-scheme`** reports the system setting; `light` also covers "has not expressed an active preference" ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-color-scheme)).
- [required] **`color-scheme`** on `:root` is code-standard rule 16's ([MDN `color-scheme`](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme)); an explicit theme sets `color-scheme: dark` (or `light`) beside its tokens. MDN also advises `<meta name="color-scheme" content="light dark">` before any CSS, "helping prevent unwanted screen flashes" ([MDN `color-scheme`](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme)).
- [moderate] **No flash.** A stored choice is applied to `<html>` by a small blocking script in `<head>`, so the attribute is set "before the main CSS paints the page" ([web.dev, theme switch](https://web.dev/articles/building/a-theme-switch-component)). A deferred module paints the wrong theme first.
- [contested] **`light-dark()`** (Baseline 2024) takes two colours or two images and depends on `color-scheme` ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/light-dark)). It is not the mechanism: it cannot carry a themed shadow, length or gradient stop list, and a component that calls it mentions a theme, which code-standard rule 53's *why* refuses. It belongs only where a project has no token build at all.

**Cases**
- Dark mode works but the date input and scrollbars stay white → add `color-scheme` beside the dark tokens (code-standard rule 16).
- A project is dark-first → the build still writes Light on `:root`; the two orders resolve identically in every state a browser can be in, and one order was kept.
- A freshness colour (green, amber, grey) changes meaning in dark mode → status colours that are product, not theme, still get a value per mode but keep their hue role; the theme swap re-points lightness, never meaning.
- A theme toggle stores its choice and the page flashes light on load → move the read into an inline script in `<head>` and add the `color-scheme` meta.

**Accessibility**
- [required] Each mode meets contrast on its own: WCAG 2.2 1.4.3, 1.4.11. code-standard rule 16. Honouring the system scheme is part of *for everyone, in any context*.

**Check**
- *Script:* `tools/css-lint/lint.mjs` *native controls follow the theme* (a dark tier comes with `color-scheme`, generated tokens included); `tools/tokens/check.mjs` proves the theme files are the build's. Parity runs each scheme a project ships (code-standard rule 35).
- *Judgement:* Does any component sheet mention a theme?

**Sources:** MDN and web.dev as linked. Sources differ on `light-dark()` as the primary mechanism; code-standard rule 53 keeps token re-pointing, one mechanism for colours, shadows and lengths alike.

## What not to tokenise

**What good looks like**
- [weak] No source sets when a value earns a token of its own; what holds is the design's binding, below.

**How**
- [required] A value the design binds is its token even if it appears once (code-standard rule 22).

**Cases**
- A max height the design never draws → a literal with a comment saying the design has no value for it (code-standard rule 22).

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* `tools/css-lint/lint.mjs` *literal is a token* (code-standard rule 22).
- *Judgement:* Would anyone ever change this value without changing the rule that uses it?

**Sources:** code-standard rule 22; no primary source sets a threshold.

## Literals with reasons

Literals in a component sheet are code-standard rules 22 and 57's.

**How**
- [required] The comment is code-standard rules 22 and 27's; it is how a future token replaces the literal.
- [weak] A size that depends on content is derived from it, never a literal with a reason ([responsive: intrinsic layout first](responsive.md#intrinsic-layout-first)).

**Cases**
- `padding: 12px` where the scale has `--space-3: 0.75rem` → the token; the gate reads it off the stored specs.
- `max-height: 32rem` on a drawer the design never caps → keep it, with `design draws no maximum` beside it.

**Accessibility**
- [required] Content-sized widths survive text resizing and translation: WCAG 2.2 1.4.4, 1.4.12 Text Spacing.

**Check**
- *Script:* `tools/css-lint/lint.mjs` *literal reason* and *literal is a token* (code-standard rule 22).
- *Judgement:* Name the input that would break this number. If there is one, derive it.

**Sources:** code-standard rule 22's evidence; no external source.

## The disabled opacity, once

The disabled opacity, and dimming once in a parent, are code-standard rule 62's.

**What good looks like**
- [required] No differing literals (`0.4`, `.5`, `0.45`) across components; the token is code-standard rule 62's.

**How**
Code-standard rule 62, written out:

```css
ds-button:has(> :disabled) { opacity: var(--dim, var(--state-disabled-opacity)); }
ds-card[disabled] > * { --dim: 1; }
```

- [required] The browser may already dim a disabled native control; a host dim on top composites twice. Neutralise the user-agent dim in the base layer once (code-standard rule 48) so the token is the only dim.

**Cases**
- Three components dim disabled at `0.4`, `0.5` and `.45` → one token; differing literals are three guesses at one design value.
- A disabled select renders at 0.35 where the design says 0.5 → the browser's own dim multiplied the token; reset the user-agent dim once in the base layer.
- A disabled group over disabled rows draws at a quarter → the group sets `--dim: 1` on its children (code-standard rule 62).
- A completed row is dimmed with opacity → not disabled, so not exempt from contrast; signal it another way (the opacity candidate in [candidates.md](candidates.md)).

**Accessibility**
- [required] WCAG 2.2 1.4.3 exempts "text or images of text that are part of an inactive user interface component" ([Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)); the exemption is why dimming disabled is safe and dimming anything else is not. code-standard rules 9 and 62.

**Check**
- *Script:* parity's opacity row on the root (code-standard rule 62's check); `tools/css-lint/lint.mjs` *literal is a token* for a typed opacity.
- *Judgement:* Is anything dimmed that is not disabled?

**Sources:** [Understanding WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html); code-standard rule 62's evidence.

## Motion tokens

**What good looks like**
- [moderate] Durations and easings are tokens from the design file, read by every transition and animation.
- [moderate] Reduced motion replaces movement with something calmer; it does not just delete feedback.

**How**
- [required] DTCG has a `duration` type (its `unit` is `ms` or `s`) and a `cubicBezier` type of four numbers whose x values are in [0, 1] ([DTCG 2025.10](https://www.designtokens.org/tr/2025.10/format/)). They become custom properties like any token: `transition: opacity var(--duration-short) var(--easing-standard)`.
- [required] `prefers-reduced-motion: reduce` says the reader "prefers an interface that removes, reduces, or replaces motion-based animations"; MDN's example swaps a scaling animation for a fade ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)). Keep fades and colour changes that carry state; remove travel, scale and parallax.
- [required] To animate a custom property itself, register it with `@property` ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@property)).

The base block that enforces the preference, and the one `!important` it is allowed, are [accessibility: reduced motion and colour scheme in code](accessibility.md#reduced-motion-and-colour-scheme-in-code).

**Cases**
- A drawer slides in over 300ms with a literal easing → read the duration and easing tokens; the next motion change is one edit.
- Reduced motion sets every duration to `0` → a script waiting for `transitionend` may never hear it; the base block's near-zero duration keeps the event firing.

**Accessibility**
- [required] [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).
- [moderate] WCAG 2.2 2.3.3 Animation from Interactions (AAA): "motion animation triggered by interaction can be disabled, unless the animation is essential" ([Understanding 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)). The design side is [accessibility: motion and vestibular safety](../ui/design/accessibility.md#motion-and-vestibular-safety).

**Check**
- *Script:* `tools/css-lint/lint.mjs` *`!important`* allows it only inside a reduced-motion block; could flag a `transition` or `animation` with a literal duration.
- *Judgement:* [accessibility: reduced motion and colour scheme in code](accessibility.md#reduced-motion-and-colour-scheme-in-code)'s.

**Sources:** DTCG and MDN as linked. Reducing non-essential motion rather than deleting it is a [candidate](candidates.md); the base block is [accessibility: reduced motion and colour scheme in code](accessibility.md#reduced-motion-and-colour-scheme-in-code)'s.

## Spacing tokens

**What good looks like**
- [strong] The primitive scale is named by number, never by t-shirt size. Carbon v11 removed `$spacing-4xs`…`$spacing-3xl` and kept `$spacing-01`…`13` ([v11 migration](https://raw.githubusercontent.com/carbon-design-system/carbon/main/docs/migration/v11.md)); Orbit v16 moved `spaceSmall`, `spaceMedium` to `space300`, `space400` to open in-between steps ([v16 guide](https://github.com/kiwicom/orbit/blob/master/docs/src/documentation/05-development/04-migration-guides/12-v16.mdx)); TDesign deprecated `@spacer` for `--td-size-1`…`16` ([`_size.less`](https://raw.githubusercontent.com/Tencent/tdesign-common/develop/style/web/theme/_size.less)). The base and the proximity rules are [visual: spacing scale and proximity](../ui/design/visual.md#spacing-scale-and-proximity).
- [moderate] A role layer on top names what a space does in the words of CSS: `padding` inside a container, `gap` between siblings, and a page role (`page-margin`, `gutter`) for page margins and region gaps, each aliasing a primitive; split `gap` by axis only where rows and columns take different values. Polaris `space-card-padding`, `space-card-gap`, `space-button-group-gap` ([`space.ts`](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-tokens/src/themes/base/space.ts)); Workday Canvas `sys.padding.*` and `sys.gap.*`, which replaced its numbered `sys.space.x1`…`x16` ([`sys.json`](https://github.com/Workday/canvas-tokens/blob/main/packages/canvas-tokens/tokens/web/sys.json)); Spectrum `base-gap-medium`, `base-padding-horizontal-medium` ([`layout.json`](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/src/layout.json)); PatternFly `--pf-t--global--spacer--gap--group--horizontal`, `--spacer--gutter--default` ([`tokens-default.scss`](https://github.com/patternfly/patternfly/blob/main/src/patternfly/base/tokens/tokens-default.scss)); Primer's `stack.padding.*` and `stack.gap.*` (8/16/24) ([functional size](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5)), Fluent's `spacingHorizontal*` and `spacingVertical*` ([spacings.ts](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/tokens/src/global/spacings.ts)), Ant's `padding*` and `margin*` aliases ([customize theme](https://ant.design/docs/react/customize-theme)); Atlassian added experimental `space.gap.*` and `space.inset.*` in `@atlaskit/tokens` 20.12 ([tokens raw](https://unpkg.com/@atlaskit/tokens/dist/es2019/artifacts/tokens-raw/atlassian-spacing.js)). `inset`, `stack` and `inline` come from [Curtis, Space in Design Systems](https://nathanacurtis.substack.com/p/space-in-design-systems-188bcbae0d62) (commentary): of 14 systems' token files read in November 2026, `inset` appears only in Atlassian's experimental set and PatternFly's `--spacer--inset--page-chrome`, and `stack` and `inline` in none; they survive as layout component names (Atlassian `Stack` and `Inline`, Polaris `BlockStack` and `InlineStack`), not token names.
- [strong] The systems that ship role tokens re-point them per mode while the primitives hold: SLDS compact remaps `VAR_SPACING_MEDIUM` 16→8px and splits its horizontal and vertical roles ([SLDS 1 tokens](https://v1.lightningdesignsystem.com/design-tokens/)); Ant's compact lowers `sizeStep` 4→2, so `sizeLG` 24→16 and every `padding*` alias follows ([genSizeMapToken](https://raw.githubusercontent.com/ant-design/ant-design/master/components/theme/themes/shared/genSizeMapToken.ts)); Primer's `controlStack.medium.gap.auto` is 8px in its fine-pointer file and 12px in its coarse one ([functional size](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5)); Polaris `light-mobile` sets `space-card-gap` 16→8px ([`space.ts`](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-tokens/src/themes/base/space.ts)). Carbon removed `$layout-01`…`07`, which only repeated spacing values and changed with no mode ([issue #5602](https://github.com/carbon-design-system/carbon/issues/5602)). How density switches is [density](#density).
- [moderate] Control height is a token apart from the spacing scale: its tier, names and Figma binding are [height tokens](#height-tokens), its values [button: button sizes](../ui/components/button.md#button-sizes).
- [weak] Components own no outer margin; the parent sets the gap, as [visual: spacing scale and proximity](../ui/design/visual.md#spacing-scale-and-proximity) already asks. Every Layout's Stack argues it ([every-layout.dev](https://every-layout.dev/layouts/stack/), commentary); Primer's `Stack` takes the gap as a prop ([Stack](https://primer.style/product/components/stack/)).
- [moderate] A zero step is a token of its own: Polaris `space-0` ([`space.ts`](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-tokens/src/themes/base/space.ts)), Atlassian `space.0`, described "Use for resetting default spacing styles" ([tokens raw](https://unpkg.com/@atlaskit/tokens/dist/es2019/artifacts/tokens-raw/atlassian-spacing.js)), Fluent `none` ([`spacings.ts`](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/tokens/src/global/spacings.ts)) and GOV.UK unit `0` ([`_spacing.scss`](https://raw.githubusercontent.com/alphagov/govuk-frontend/main/packages/govuk-frontend/src/govuk/settings/_spacing.scss)); Workday's roles `padding.none` and `gap.none` alias `base.size.0` ([`sys.json`](https://github.com/Workday/canvas-tokens/blob/main/packages/canvas-tokens/tokens/web/sys.json)). Primer has none: its smallest base size is 2px ([`size.json5`](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/base/size/size.json5)). A zero token records `no space` as a decision, so a zero value is bound in Figma like any other and can be re-pointed to a step later. Spectrum, Carbon and USWDS were not confirmed (USWDS's changelog mentions a `0` unit; its spacing table does not list one).

**How**
- [strong] Name the primitive by multiplier with the base stated (`space-100` = 4px, `space-400` = 16px, as Polaris; Atlassian's `space.100` is 8px on an 8px base) or by value (`base.size.16`, as Primer, [base size](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/base/size/size.json5)). A multiplier name means different px in different systems (`space-200` is 16px in Atlassian, 8px in Polaris, and Spectrum's index `spacing-200` is 12px), so the scale's description says its base. Closed scales ship 9 to 19 steps ([Polaris `space.ts`](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-tokens/src/themes/base/space.ts), [Atlassian](https://atlassian.design/foundations/spacing), [Spectrum `layout.json`](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/src/layout.json)).
- [strong] Every role aliases a primitive, named by its design-file path (code-standard rule 52); a mode re-points the alias, as in [density](#density). Primer's functional tokens ([functional size](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5)) and Polaris's `space-card-padding` → `space-400` ([`space.ts`](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-tokens/src/themes/base/space.ts)) are aliases; Spectrum's per-component tokens are mostly literal px (about 387 literals to 88 references in [`layout.json`](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/src/layout.json)), which cuts them from the scale.
- [weak] Responsive: GOV.UK keeps units 0 to 3 (0, 5, 10, 15px) at every width and shrinks 4 to 9 on mobile (unit 6: 20px, 30px from tablet) ([`_spacing.scss`](https://raw.githubusercontent.com/alphagov/govuk-frontend/main/packages/govuk-frontend/src/govuk/settings/_spacing.scss)), the one shipped per-breakpoint map read. Breakpoint strategy is [responsive.md](responsive.md)'s.
- [weak] Responsive values on one component: no system read documents breakpoint modes on component spacing tokens. The shipped routes are a role per breakpoint (GOV.UK, above); component tokens suffixed per breakpoint and applied in media queries, as Amsterdam's `vi-medium` and `vi-wide`, with the caution that a compact override must cover every responsive variant ([contributing guide](https://cdn.jsdelivr.net/npm/@amsterdam/design-system-tokens@4.0.1/CONTRIBUTING.md)); and one token with a value per platform scale, Spectrum's `base-height-medium` at 32px on desktop and 40px on mobile ([`layout.json`](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/src/layout.json)). Spectrum says component tokens "play a much smaller role" than semantic ones ([design tokens](https://spectrum.adobe.com/page/design-tokens)). Figma supports a separate collection for spatial values ([variables overview](https://help.figma.com/hc/en-us/articles/14506821864087-Overview-of-variables-collections-and-modes)); a forum thread reports that modes do not follow a frame's width ([thread](https://forum.figma.com/suggest-a-feature-11/automatic-variable-mode-switching-for-true-responsive-previews-44209), user-reported). Polaris and HeroUI vary button height by breakpoint in their styles ([button: button sizes](../ui/components/button.md#button-sizes)), but a component-token collection with breakpoint modes is a project choice with no shipping precedent found.
- [moderate] Padding from height: Primer fixes its 32px control height with 6px block padding inside it; Carbon's mixin computes block padding as half of the height less one line, less 1px "to compensate for border width" ([button mixins](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/button/_mixins.scss)), in CSS `calc((var(--control-height-md) - 1lh) / 2 - 1px)`. Fluent sets padding only (5px + 20 + 5 + 2px border = 32), so its height follows the font ([Button styles](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-button/library/src/components/Button/useButtonStyles.styles.ts)). Height as a minimum is [figma handoff: auto layout to flex and grid](figma-handoff.md#auto-layout-to-flex-and-grid).
- [moderate] Platforms: store each token as a DTCG `dimension` in px (`px` or `rem` are the only units; no spacing type) ([DTCG 2025.10](https://www.designtokens.org/tr/2025.10/format/)); generate rem, dp and pt with Style Dictionary's `size/pxToRem`, `size/compose/remToDp`, `size/swift/remToCGFloat` ([transforms](https://styledictionary.com/reference/hooks/transforms/predefined/)). Padding is CSS `padding-block`/`padding-inline`, Compose `Modifier.padding(PaddingValues)`, SwiftUI `.padding(EdgeInsets)`; gap is CSS `gap`, `Arrangement.spacedBy`, `VStack`/`HStack(spacing:)`. Name sides start and end ([PaddingValues](https://developer.android.com/reference/kotlin/androidx/compose/foundation/layout/PaddingValues): `Absolute` does not flip).
- [moderate] In Figma: the plugin API has a `GAP` scope and no padding scope, and a `GAP` variable shows in both pickers ([`VariableScope`](https://developers.figma.com/docs/plugins/api/VariableScope/)), while Figma's help page lists gap and padding ([guide to variables](https://help.figma.com/hc/en-us/articles/15145852043927-Guide-to-variables-in-Figma)); hidden collections keep resolving through aliases; number variables carry no unit, and a mode carries no breakpoint width. Modes: 10 per collection on Professional, 20 on Organization ([plans](https://help.figma.com/hc/en-us/articles/360040328273)).
- [weak] Each role's description holds use-for and not-for lines: Atlassian's newer `space.gap.*` and `space.inset.*` descriptions say what not to use them for ([tokens raw](https://unpkg.com/@atlaskit/tokens/dist/es2019/artifacts/tokens-raw/atlassian-spacing.js)); Carbon's page lists values only ([Carbon spacing](https://carbondesignsystem.com/elements/spacing/overview/)).
- [moderate] Audit: in Figma, a non-zero `itemSpacing`, `counterAxisSpacing`, padding side or grid gap with no `boundVariables` entry is unbound ([`VariableBindableNodeField`](https://developers.figma.com/docs/plugins/api/VariableBindableNodeField/)); library analytics counts bound usage only ([library analytics](https://developers.figma.com/docs/rest-api/library-analytics-endpoints/)); Check designs suggests variables by similarity ([help](https://help.figma.com/hc/en-us/articles/39592284074263)). In code, the shipped linters each cover part: Atlassian `ensure-design-token-usage` resolves `gridSize()` to 8px and skips calls with arguments; Polaris stylelint bans px, rem and em on padding, margin and gap; Primer `primer/spacing` accepts any value within 1px of a base size; Mozilla `use-design-tokens` warns a px equals its rem token only at a 16px root ([space rule](https://firefox-source-docs.mozilla.org/code-quality/lint/linters/stylelint-plugin-mozilla/rules/use-design-tokens/space.html)).
- [moderate] Migration as the systems ran it: Carbon v11 renamed `$layout-01`→`$spacing-05` (1rem) with values kept; Polaris v12 renamed `--p-space-4`→`--p-space-400` with `v12-styles-replace-custom-property-space`, documented its one value change (a legacy card 20→16px) apart from the rename, and left a comment on what its codemods could not convert ([v12 guide](https://raw.githubusercontent.com/Shopify/polaris-react-archive/main/polaris.shopify.com/content/version-guides/migrating-from-v11-to-v12.mdx)); Primer mapped `$spacer-3`→`--base-size-16` and advised the raw value or the closest step between steps ([migrating](https://primer.style/product/primitives/migrating/)); Atlassian's autofix applies exact matches only.

**Cases**
- Card, row, field gap and page margin all `space-400` → four roles (`padding-md`, `padding-row-md`, `gap-md`, `page-margin`) that share a value today and diverge under compact or mobile.
- A 32px button renders 34px → the 1px border sits outside 6px padding; derive padding from the height token, less the border.
- `margin-bottom: 24px` on a card inside a 16px-gap grid → rows 40px apart; drop the margin, the grid's gap owns it.
- `18px` on 40 card tops in Figma → a missing role, not noise; decide 16 or a new step once, by count.
- `spacing-medium` is 16px in one file and 8px in another → map by file, never by name.
- A role scoped to every field shows up in radius and width pickers → scope roles to `GAP`, primitives to none.

**Accessibility**
- [required] Spacing in rem (code-standard rule 54); no fixed heights around text (WCAG 2.2 1.4.12). Target sizes under compact are [density](#density)'s.
- [moderate] Negative values map to margin or a bleed component, never to padding: CSS rejects negative padding, and Compose clamps `PaddingValues.minus` at zero ([PaddingValues](https://developer.android.com/reference/kotlin/androidx/compose/foundation/layout/PaddingValues)); Atlassian ships `Bleed` for it ([Bleed](https://atlassian.design/components/primitives/bleed/examples)).

**Check**
- *Script:* `tools/css-lint/lint.mjs` *literal is a token* catches a literal equal to a spacing token; could flag a primitive spacing token in a component sheet, a role with a literal value, and margin on a component's root. On Figma, the unbound-field walk above; the parity run compares gap and padding per layer.
- *Judgement:* does each role name a mode that changes it; does each component's padding include its border; does any component carry outer margin?

**Sources:** as linked; Curtis and Every Layout are commentary. Sources agree on numbers over t-shirt names and on aliasing. They differ on how far the role layer goes: Braid one role name, Polaris four aliases, Primer about 44, Spectrum hundreds; the evidence above favours roles that a mode re-points.

## Radius tokens

**What good looks like**
- [moderate] One short primitive scale from `none` to `full`, six to ten steps, named by t-shirt word or by value, not by index. Atlassian ships eight (`radius.xsmall` 2px to `radius.xxlarge` 16px, `full`, `tile`; [tokens](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.12.0/dist/esm/artifacts/tokens-raw/atlassian-shape.js)), Material ten (`corner.none` to `corner.full`; [shape tokens](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/latest/sass/_md-sys-shape.scss)), Carbon v12 value-named `border-radius-00` to `-max` ([layout tokens](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/layout/tokens/layout.tokens.json)). Spectrum 2 reused `corner-radius-200` for 5px after it meant 8px ([changelog](https://cdn.jsdelivr.net/npm/@adobe/spectrum-tokens@15.7.0/CHANGELOG.md)), the risk of index names.
- [strong] Roles on top, each aliasing a step, and components use roles only, as [Atlassian's radius tokens](https://atlassian.design/foundations/radius) assign each step a job; the role mapping is [visual: elevation, borders, radius and shape](../ui/design/visual.md#elevation-borders-radius-and-shape).
- [strong] `full` is a large fixed length, `9999px` on the web, never `50%`: a percentage resolves per axis and draws an ellipse on a wide box, while an oversized length is scaled to half the short side ([CSS Backgrounds 3, corner overlap](https://www.w3.org/TR/css-backgrounds-3/#corner-overlap)). On Android a 50% corner is measured against the shorter side and is a pill ([`RelativeCornerSize`](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/shape/RelativeCornerSize.java)).

**How**
- [strong] Never mix `full` with small radii on one box: the overlap rule scales all four corners by one factor ([corner overlap](https://www.w3.org/TR/css-backgrounds-3/#corner-overlap)), so `9999px 9999px 8px 8px` on a 52px tab leaves the 8px corners at 0.04px. Write the round side as half the known control height.
- [moderate] A rounder theme or brand is one factor over the scale, not a scale per theme: Radix writes each step as `calc(3px * var(--scaling) * var(--radius-factor))` and up ([radius.css](https://raw.githubusercontent.com/radix-ui/themes/main/packages/radix-ui-themes/src/styles/tokens/radius.css)); shadcn moved from `calc(var(--radius) - 4px)` to multipliers in February 2026 ([commit](https://github.com/shadcn-ui/ui/commit/dc3eb9081a99abb3ba10c3d9f2f2b15f903a89c2)), since subtraction goes negative. Atlassian tried per-theme role mappings (`shape-rounder`, `shape-roundest`) and removed them ([changelog](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.12.0/CHANGELOG.md)). In Figma, where variables cannot multiply, the factor becomes a mode.
- [weak] Radius per control size is split: Primer keeps `--borderRadius-medium` at every button size ([ButtonBase CSS](https://github.com/primer/react/blob/main/packages/react/src/Button/ButtonBase.module.css)); Spectrum ships size-dependent aliases such as `corner-radius-medium-size-small` ([layout.json](https://cdn.jsdelivr.net/npm/@adobe/spectrum-tokens@15.7.0/src/layout.json)). Pick one rule.
- [strong] Per-corner radii use logical names: CSS `border-start-start-radius` and its three siblings ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/border-start-start-radius)), Compose `RoundedCornerShape(topStart, …)`, which mirrors in right-to-left, never `AbsoluteRoundedCornerShape` ([source](https://github.com/androidx/androidx/blob/androidx-main/compose/foundation/foundation/src/commonMain/kotlin/androidx/compose/foundation/shape/RoundedCornerShape.kt)). Carbon v12 gives its button one custom property per logical corner ([`_radius.scss`](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/button/_radius.scss)).
- [required] A radius is a DTCG `dimension`; no composite type carries it, so four corners are four tokens ([DTCG 2025.10](https://www.designtokens.org/tr/2025.10/format/)).
- [strong] Build px-authored radii with px-aware transforms: Style Dictionary's native `size/remToDp` and `size/swift/remToCGFloat` multiply by 16 whatever the unit, so 6px becomes 96dp, and a radius typed other than `dimension` gets no size transform ([transforms source](https://github.com/style-dictionary/style-dictionary/blob/main/lib/common/transforms.js)).
- [contested] Unit: Polaris, Primer and Atlassian ship radius in rem ([Primer `--borderRadius-medium: 0.375rem`](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/radius.json5), [Atlassian shape CSS](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.12.0/dist/esm/artifacts/themes/atlassian-shape.js)); Spectrum and Material in px and dp; none states why. The toolkit keeps radii px (code-standard rule 54).
- [moderate] Corner style is a platform finish, not a token value: Figma cannot bind `cornerSmoothing` to a variable ([`VariableBindableNodeField`](https://developers.figma.com/docs/plugins/api/VariableBindableNodeField/)); iOS uses `.continuous` ([`RoundedCornerStyle`](https://developer.apple.com/documentation/swiftui/roundedcornerstyle/continuous)); CSS `corner-shape` ships in Chrome 139 and Safari 27.3, Firefox in preview only ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/corner-shape), [browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/css/properties/corner-shape.json)). An oversized radius clamps per edge in Figma, to half that edge ([plugin typings, `CornerMixin`](https://github.com/figma/plugin-typings/blob/master/plugin-api.d.ts)), and scales all four corners together in CSS (corner overlap, above).
- [moderate] **Figma's corner smoothing is drawn in CSS as the plain radius, not as `corner-shape`.** The rule is code-standard rule 70, checked by tools/css-lint; the measurement is `smoothing-drawn-closest-by-radius` in figma-facts. Figma's smoothing is its own curve: "The curvature of a squircle's perimeter is continuous, whereas a rounded square's is not" ([Figma, desperately seeking squircles](https://www.figma.com/blog/desperately-seeking-squircles/)), 0.6 "means the corner matches the iOS 7 "squircle" icon shape" ([`cornerSmoothing`](https://developers.figma.com/docs/plugins/api/properties/nodes-cornersmoothing/)), and a smoothed corner reaches r·(1 + s) along each side, cut to half the shorter side (the toolkit's probe, `smoothing-capped-by-side` in [figma-facts.json](../../tools/component-contract/figma-facts.json)). CSS keeps its shape "within the region specified by border-radius", and `squircle` is "Equivalent to superellipse(2)" ([CSS Borders 4](https://drafts.csswg.org/css-borders-4/#corner-shaping)), so a superellipse at the design's radius turns the corner inside r where Figma's runs out to r·(1 + s), and reads squarer. Measured against Figma's own outline (36 shapes 200 to 400px wide, radius 8 to 40, smoothing 0.3, 0.6 and 1; the share of edge pixels whose coverage differs by more than a quarter; the toolkit's measurement, 2026-12-09): at smoothing up to 0.6 a plain `border-radius` is the closest of those drawings every time (0.03 to 0.90, against 1.8 to 9.6 for a superellipse at the radius); at 1, where 2r fits in half the shorter side, a superellipse with its radius enlarged to r·(1 + s) wins (0.01 to 0.46, against 0.67 to 2.4 for the plain radius). No web system read uses `corner-shape`; on iOS, Spectrum 2 asks for Apple's continuous style ([Spectrum rounding](https://github.com/adobe/spectrum-design-data/blob/main/docs/s2-docs/foundations/styles/object-styles/rounding.md)) and Fluent ships `.continuous` ([Fluent `Button.swift`](https://github.com/microsoft/fluentui-apple/blob/main/Sources/FluentUI_iOS/Components/Button/Button.swift)), while Material's shapes keep `smoothing = 0f` ([`MaterialShapes.java`](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/shape/MaterialShapes.java)). SwiftUI's `RoundedRectangle` defaults to `.continuous` ([`RoundedRectangle`](https://developer.apple.com/documentation/swiftui/roundedrectangle)), which Apple equates with no Figma value; Compose smooths only polygon shapes, and its `CornerRounding` smoothing of 1 means no circular arc left, not Figma's 1 ([`CornerRounding`](https://developer.android.com/reference/kotlin/androidx/graphics/shapes/CornerRounding)).
- [moderate] **A superellipse fitted to the smoothing beats the plain radius where the box leaves room.** With both the radius and `K` fitted to Figma's curve, rather than the superellipse at the design's radius measured above, `corner-shape: superellipse(K)` is closer than the plain radius at smoothing 0.6 and up wherever r·(1 + s) fits in half the shorter side. It loses at smoothing 0.3 (on a 320×200 box, radius 16), and wherever r·(1 + s) passes half the shorter side, so Figma cuts the smoothing (marked *cut* below). The figure is the share of edge pixels off by more than a quarter; the largest single gap can still favour the plain radius (at 320×200, 40, 1.0: 1.3px plain against 1.8px fitted). Same metric and Figma outline as above, headless Chrome 159, the toolkit's measurement of 2026-12-27:

  | Shape, radius, smoothing | Plain radius | Fitted r′ and K | Fitted |
  |---|---|---|---|
  | 134×44, 12, 0.6 | 0.354 | 1.206r, 1.336 | 0.102 |
  | 320×200, 24, 0.6 | 0.566 | 1.206r, 1.336 | 0.459 |
  | 320×200, 24, 0.8 | 1.047 | 1.501r, 1.690 | 0.198 |
  | 320×200, 40, 1.0 | 2.412 | 2.225r, 2.298 | 0.017 |
  | 320×200, 16, 0.3 | 0.031 | 1.038r, 1.074 | 0.067 |
  | 56×32, 12, 0.6 (cut) | 0.027 | 1.206r, 1.336 | 0.403 |
  | 400×120, 40, 1.0 (cut) | 0.576 | 2.225r, 2.298 | 8.065 |

  In pixels, the 24px corner at 0.6 is at most 0.30px off with the plain radius, 0.11px fitted and 4.5px with `squircle`. `K` is CSS's own exponent: the curve is x^(2^K) + y^(2^K) = 1, and `squircle` is `superellipse(2)` ([CSS Borders 4](https://drafts.csswg.org/css-borders-4/#corner-shaping)). `corner-shape` ships in Chrome 139 and Safari 27.3; Firefox only in preview ([browser-compat-data `corner-shape`](https://github.com/mdn/browser-compat-data/blob/main/css/properties/corner-shape.json)), so it sits in `@supports` over the plain radius. code-standard rule 70 departs: it writes nothing for smoothing, because whether the box leaves room is not known to a stylesheet. Its evidence, that the plain radius is closest at every smoothing up to 0.6, holds only for the drawings it measured (report a9b3cae2).
- [moderate] In Figma: primitives hidden and unscoped; roles scoped to `CORNER_RADIUS` ([`VariableScope`](https://developers.figma.com/docs/plugins/api/VariableScope/)) with code syntax per platform; each of `cornerRadius`, `topLeftRadius`, `topRightRadius`, `bottomLeftRadius` and `bottomRightRadius` is bindable. A multi-value Tokens Studio radius is skipped on export to variables ([Tokens Studio](https://docs.tokens.studio/manage-tokens/token-types/dimension/border-radius)).
- [moderate] Lint: Atlassian `use-tokens-shape` ([rule](https://atlassian.design/components/eslint-plugin-design-system/use-tokens-shape/usage)), Mozilla `use-design-tokens` ([radius rule](https://github.com/mozilla-firefox/firefox/blob/main/docs/code-quality/lint/linters/stylelint-plugin-mozilla/rules/use-design-tokens/border-radius.md)), Primer `primer/borders` ([plugin](https://github.com/primer/stylelint-config/blob/main/plugins/borders.js)), which warns against the `--borderRadius-default` its own token file prefers: the lint is updated with the tokens.
- [moderate] Migration as Atlassian ran it: seven `border.radius.*` tokens deprecated in August 2025 and deleted in October, the eighth new `radius.*` token added in November, a mapping for every old name (one to a raw 16px), and the visible change (buttons 4px to 6px) shipped separately behind a feature gate ([changelog](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.12.0/CHANGELOG.md)). Polaris renamed three times, each with a codemod ([v12 codemod](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-migrator/src/migrations/v12-styles-replace-custom-property-border/transform.ts)).
- [strong] Docs are generated from the tokens: Atlassian's site gives `radius.full` as 999px against 9999px in its package, and Fluent's gives Large and X-Large as 8 and 12px against 6 and 8px in [code](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/tokens/src/global/borderRadius.ts).

**Cases**
- `border-radius: 50%` on a 160 by 44 button → an 80 by 22 oval; `radius.full` at 9999px.
- A Compose `Corner.Full` ported to CSS as `50%` → ovals on the web; map `full` per platform.
- `--radius-sm: calc(var(--radius) - 4px)` with `--radius: 2px` → a negative radius; multiply.
- A 6px radius through `size/remToDp` → 96dp; `size/dp` or a custom transform.
- `border-top-left-radius` on a side sheet → the wrong side rounds in Arabic; `border-start-start-radius`.
- A radius variable with every scope → offered for stroke widths; scope it to `CORNER_RADIUS`.

**Accessibility**
- [required] WCAG 2.2 2.5.8 measures whether a 24 by 24 square fits in the target, and rounded corners can leave too little room ([Understanding target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)): a 24px round target fails the size test and needs the spacing exception.
- [strong] Forced colours keep `border-radius` but drop `box-shadow` ([CSS Color Adjustment](https://www.w3.org/TR/css-color-adjust-1/)), so a rounded shape drawn only by a shadow disappears there.

**Check**
- *Script:* could flag a raw `border-radius`, `50%` on a non-square box, `9999px` mixed with a small radius, a physical corner property, and in Figma a corner field with no `boundVariables` entry. `tools/css-lint/lint.mjs` *literal is a token* covers a literal equal to a token.
- *Judgement:* does every control share one role; is every nested radius the outer less the padding?

**Sources:** as linked. Systems agree on a short scale, roles by job, `full` as a large length and logical corners; they differ on naming (t-shirt, value, index), radius per size, and px against rem.

## Control sizes at a glance

Each size a control or its popup takes, the property that writes it in CSS and Figma, and where its values live. The values are copied from the owner pages, which keep the sources; tier, names and binding are [height tokens](#height-tokens) and [width tokens](#width-tokens).

| Size | CSS property | Figma field | Values, with weight | Owner |
|---|---|---|---|---|
| Control height | `min-block-size` | `minHeight`; `height` where fixed | 24, 32 and 40 the core; 32 the commonest web default [strong] | [button: button sizes](../ui/components/button.md#button-sizes) |
| Icon-only button width | `min-inline-size` | `width`, on the height's step | the control-height step, square [weak] | [height tokens](#height-tokens), [button: icon-only buttons](../ui/components/button.md#icon-only-buttons) |
| Field maximum width (presets) | `max-inline-size` | `maxWidth` | in characters (GOV.UK 2 to 30, USWDS 5 to 50ex) or in px (Atlassian 80 to 480, Spectrum 144 to 416) [contested]; a preset is a maximum over the full default [strong] | [forms: field widths](../ui/patterns/forms.md#field-widths) |
| Select minimum width | `min-inline-size` | `minWidth` | Fluent 250px, GOV.UK 11.5em, Spectrum 2 times the field's height [strong] | [select](../ui/components/select.md#select-dropdown) |
| Combobox list width | `width: anchor-size(width)`; `min-width` where long options must not wrap | none in the KB | the field's width [strong] | [combobox: list size and placement](../ui/components/combobox.md#list-size-and-placement) |
| Menu width | `min-inline-size`, `max-inline-size` | `minWidth`, `maxWidth` | a minimum near 112 to 160px, a maximum near 280 to 320px [contested] | [menu: size and width](../ui/components/menu.md#size-and-width) |
| Popover maximum width | `max-inline-size` | `maxWidth` | near 300 to 480px [strong] | [popover: popovers](../ui/components/popover.md#popovers) |
| Text-area maximum height | `max-block-size` in `lh`, with `field-sizing: content` [moderate] | none in the KB | no weighted value; a case caps it at about ten rows | [text area: height and resizing](../ui/components/text-area.md#height-and-resizing) |

The select, menu and popover pages name no CSS property; the logical names follow [forms: field widths](../ui/patterns/forms.md#field-widths)' build. The Figma fields are the bindable ones [width tokens](#width-tokens) lists.

## Height tokens

The heights controls take (a button, a field, a select, a menu row) as tokens: their tier, how a component reads them, which CSS property writes them, and how Figma holds them. The values are in the [table above](#control-sizes-at-a-glance); a field's maximum height, the text area's, is [text area: height and resizing](../ui/components/text-area.md#height-and-resizing); a mode that re-points the steps is [density](#density).

**What good looks like**
- [moderate] **Control height is one scale apart from spacing, shared by every control.** Primer `control.small.size`, `control.medium.size`, `control.large.size`, medium aliasing `base.size.32` ([size.json5](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5)). Spectrum `base-height-extra-small` … `base-height-3x-large`, 20 to 64px on desktop; it deprecated its `component-height-*` tokens as "Consolidated into the shared base-height-* scale" ([`layout.json`](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/packages/tokens/src/layout.json)), though its CSS button still reads `--spectrum-component-height-100` ([button CSS](https://raw.githubusercontent.com/adobe/spectrum-css/main/components/button/index.css)). Carbon's `size.height` map, `xs` 24px to `2xl` 80px ([`_layout.scss`](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/utilities/_layout.scss)). Workday's system `size.xs` … `size.lg`, 24 to 48px, on a scale from `xxxs` to `xxl` that also sizes switches, badges, table cells and toasts ("Used for buttons, segmented controls, banners, input fields, and menu list items", [system `size.json`](https://raw.githubusercontent.com/Workday/canvas-tokens/main/packages/canvas-tokens/src/tokens/dtcg/system/size.json)).
- [moderate] **The tier is the shared one; a component reads it rather than owning a number.** Primer and Workday alias a base scale from a semantic step (Workday `size.md` → `{size.500}`, 40px, [base `size.json`](https://raw.githubusercontent.com/Workday/canvas-tokens/main/packages/canvas-tokens/src/tokens/dtcg/base/size.json); its button still reads the older `system.legacy.size.*` set, [BaseButton.tsx](https://raw.githubusercontent.com/Workday/canvas-kit/master/modules/react/button/lib/BaseButton.tsx)). Carbon's is a layout token each component may redefine (`redefine-tokens`, same `_layout.scss`). Polaris's button reads the primitive `--p-height-*` scale directly (`--p-height-800` is 2rem, [polaris-tokens CSS](https://unpkg.com/@shopify/polaris-tokens@9.4.2/dist/css/styles.css), [Button.module.css](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Button/Button.module.css)). Material 3 alone gives the button its own token, holding a literal: `filled-button` `container-height` 40px ([`_md-comp-filled-button.scss`](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-filled-button.scss)). figma-standard rule 49 has a component token alias a semantic one, so a component height token, where a project keeps one, points at the shared step.
- [contested] **Some systems ship no height token.** Atlassian's token groups have no size or height group, and its button writes `height: 2rem` ([token names](https://unpkg.com/@atlaskit/tokens/dist/cjs/artifacts/token-names.js), [button CSS](https://unpkg.com/@atlaskit/button/dist/esm/new-button/variants/shared/button-base.compiled.css)). Fluent 2's token types have none; its button's height follows padding and line height ([`types.ts`](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/tokens/src/types.ts), [Button styles](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-button/library/src/components/Button/useButtonStyles.styles.ts)).
- [moderate] **Controls read the scale everywhere; interactive rows read it in most systems, not all.** Primer's control sizes are "for interactive controls (buttons, inputs, selects)" ([size.json5](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5)); its rows take primitives or their own numbers: UnderlineNav items `height: var(--base-size-32)`, TreeView `--min-item-height: 2rem` ([UnderlineTabbedInterface CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/internal/components/UnderlineTabbedInterface.module.css), [TreeView CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/TreeView/TreeView.module.css)). Workday's step descriptions put rows on the scale: `size.md` "menu list items", `size.lg` "expandable triggers, tabs", `size.xl` "table cells and toasts", `size.xxl` "expandable containers in their collapsed state" ([system `size.json`](https://raw.githubusercontent.com/Workday/canvas-tokens/main/packages/canvas-tokens/src/tokens/dtcg/system/size.json)); its menu item reads `system.size.md` and its tabs `system.size.lg`, though its table cell writes `minHeight: '3.5rem'` ([MenuItem.tsx](https://raw.githubusercontent.com/Workday/canvas-kit/master/modules/react/menu/lib/MenuItem.tsx), [TabsItem.tsx](https://raw.githubusercontent.com/Workday/canvas-kit/master/modules/react/tabs/lib/TabsItem.tsx), [BaseTableCell.tsx](https://raw.githubusercontent.com/Workday/canvas-kit/master/modules/react/table/lib/parts/BaseTableCell.tsx)). Spectrum aliases its accordion item (`--spectrum-accordion-item-height: var(--spectrum-component-height-200)`), menu item, tag, side-nav and tree-view items to the scale, and its table row to `list-item-height-medium`, off it ([accordion CSS](https://raw.githubusercontent.com/adobe/spectrum-css/main/components/accordion/index.css), [menu CSS](https://raw.githubusercontent.com/adobe/spectrum-css/main/components/menu/index.css), [table CSS](https://raw.githubusercontent.com/adobe/spectrum-css/main/components/table/index.css)). Carbon puts its accordion (`min-block-size: layout.size('height')`), tabs, tags and list-box items on the scale, and writes menu items, table rows and tree items as literals (`block-size: 2rem`, `convert.to-rem(24px)`) ([accordion](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/accordion/_accordion.scss), [menu](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/menu/_menu.scss), [data table](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/data-table/_data-table.scss)). Material 3 has no shared scale: a list item's `one-line-container-height` is 56, a tab 48, a data-table row 52, each a component token ([`_md-comp-list.scss`](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-comp-list.scss), [list item](https://raw.githubusercontent.com/material-components/material-web/main/list/internal/listitem/_list-item.scss)). Polaris splits: Tabs read `--p-height-700`, an ActionList item `min-height: var(--p-space-800)` from the space scale, a Tag `min-height: 24px` ([Tabs CSS](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Tabs/Tabs.module.css), [ActionList CSS](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/ActionList/ActionList.module.css), [Tag CSS](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Tag/Tag.module.css)). Primer's ActionList and the Primer and Polaris tables set no height, only padding. Only Primer's and Workday's descriptions say which components the scale is for.
- [moderate] **Written as a minimum height, so a wrapped label grows the control.** `min-height` or `min-block-size` in Carbon (`min-block-size: layout.size('height')`, [button mixins](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/styles/scss/components/button/_mixins.scss)), Spectrum ([button CSS](https://raw.githubusercontent.com/adobe/spectrum-css/main/components/button/index.css)), Polaris and Material 3, whose source says "min-height instead of height so that label can wrap and expand height" ([`_shared.scss`](https://raw.githubusercontent.com/material-components/material-web/main/button/internal/_shared.scss)). A fixed `height` in Primer, which switches to `min-height` when the label wraps ([ButtonBase CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/Button/ButtonBase.module.css)), Workday ([BaseButton.tsx](https://raw.githubusercontent.com/Workday/canvas-kit/master/modules/react/button/lib/BaseButton.tsx)) and Atlassian. Padding from the height is [spacing tokens](#spacing-tokens).
- [strong] **Words at the shared tier, numbers at the primitive.** Primer, Spectrum, Carbon and Workday name the steps small, medium, large (or `sm`, `md`, `lg`); Polaris `600` … `900` and Workday's base `300` … `600` are numbers (sources above). A step's word carries no height across systems ([button: button sizes](../ui/components/button.md#button-sizes)).

**How**
- [required] **In Figma a control height is a number variable scoped `Width and height`**, bound to each variant's `minHeight`, the field that mirrors `min-block-size`, or to `height` where the frame is fixed. The scope and the bindable fields are as for [width tokens](#width-tokens) ([`VariableBindableNodeField`](https://developers.figma.com/docs/plugins/api/VariableBindableNodeField/)). Every visual value a component draws is bound (figma-standard rule 29).
- [required] **Where the field is.** Minimum and maximum height exist on an auto-layout frame and its direct children only, set from the Height dropdown beside Hug ("at the same time as other resizing properties"), and take a number variable from the same field ([Figma: guide to auto layout](https://help.figma.com/hc/en-us/articles/360040451373), [variables](https://help.figma.com/hc/en-us/articles/14506821864087), [apply variables](https://help.figma.com/hc/en-us/articles/15343107263511)); the plugin API's `minHeight` is "Applicable only to auto-layout frames and their direct children" ([plugin typings](https://unpkg.com/@figma/plugin-typings/plugin-api.d.ts)). So a button variant is an auto-layout frame, Hug in height, its minimum height bound to the step, its padding bound to spacing.
- [moderate] **Hug stops at the minimum.** A Hug frame shrinks to its content but never below its minimum height, and grows past it when the content does (a wrapped label): the toolkit's maintainer's test in Figma, 2026-12-04, the same as `min-block-size` in CSS. The frame's alignment places the spare height, so a button centres vertically; the guide says alignment shows no change only while Hug leaves no extra space ([guide to auto layout](https://help.figma.com/hc/en-us/articles/360040451373)).
- [moderate] **An interactive row's minimum height binds like a control's.** An accordion header, menu or list row, tab or tag whose minimum height matches a control-height step binds that step, as Spectrum, Workday and Carbon's accordion do (above), so a [density](#density) mode moves rows with the controls. One that matches no step binds a size primitive or a component token aliasing one (figma-standard rule 49), as Primer's `base-size-32` and Material's list-item token do. A row sized by its padding alone, as Primer's ActionList and tables are, has no minimum to bind. So the components audit's raw `minHeight` finding holds for any component, not controls only (figma-standard rule 29).
- [weak] **An instance can override it.** `minHeight` is among the fields an instance records as overridden (`NodeChangeProperty`, same typings), so a library update to the variable reaches instances that kept the binding, not ones given a raw number.
- [weak] **A square icon-only button binds width and height to the same step.** Primer's code sizes its IconButton's width with the same `control-*-size` as its height ([ButtonBase CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/Button/ButtonBase.module.css)); no kit read documents it in Figma.
- [moderate] **What official kits publish and bind.** Ten kits read through Figma's cloud server, each kit's default Button and text-field variants, 2026-12-22 (Carbon, Atlassian, Cloudscape, Codex, Elastic, Material 3, Fluent 2, PatternFly, Primer, USWDS), with Primer's and Spectrum's builds.
  - *Published.* Primer's build: `control/medium/size` = 32 in collection `pattern/size`, scope `WIDTH_HEIGHT` only, one `default` mode and no size or density mode, aliasing `base/size/32` in a `base/size` collection scoped `WIDTH_HEIGHT` and `GAP` ([Primer dimension.json](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/dimension/dimension.json); from [functional size.json5](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5) and [base size.json5](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/base/size/size.json5), whose scope `size` [figmaAttributes.ts](https://raw.githubusercontent.com/primer/primitives/main/src/transformers/figmaAttributes.ts) writes as `WIDTH_HEIGHT`, by [buildFigma.ts](https://raw.githubusercontent.com/primer/primitives/main/scripts/buildFigma.ts)); its kit holds `control/{xsmall…xlarge}/size`, 24 to 48. Spectrum: `platformScale/component-height-100` = 32, a raw value, in collection `.Platform scale` with one `Desktop` mode ([Spectrum web snapshot](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/platforms/figma/web.snapshot.json)). USWDS: `@-component/input/min-height`, 40 in its default mode and 48 in its project theme. Codex: by pixel in a decision tier, `Decision Tokens/Size/32px (size-200)` in a `Size & Spacing` collection. Carbon, Atlassian, Cloudscape, Material 3, Fluent 2 and PatternFly: no control-height variable. The size words sit under a role segment (`control`, `component-height`, `input`) or a plain size scale, never under `button`.
  - *Bound.* Only Codex binds a button's height: its medium Button binds `height`, `minHeight` and `maxHeight` to `Size/32px`, its TextInput `height` and `minHeight` to the same. Elastic binds its button's `height` to a spacing variable (`Spaces/XXL`, 40). Primer binds its button's padding and gap to `control/medium/*` and leaves the height raw. The other seven leave button and field heights raw; where they bind anything, it is padding to spacing.
  - So binding `minHeight` to a control-height step is the toolkit's rule (figma-standard rule 29), held by one kit, not the kits' common practice.
- [weak] **A mode re-points the shared step, and the primitives hold.** Spectrum's heights are one token with a desktop and a mobile value (`base-height-medium` 32 and 40px, `layout.json` above), which its Figma plugin writes as modes of one collection, desktop the default ([Figma plugin `convert.rs`](https://raw.githubusercontent.com/adobe/spectrum-design-data/main/sdk/plugins/figma/src/mapping/convert.rs)). In code the same is [density](#density).

**Cases**
- A Button whose variants carry raw minimum heights of 48, 40 and 32 → bind each to the control-height step it matches (`lg`, `md`, `sm`), aliasing the size primitives; a field and a select of the same step bind the same variable.
- A `Button/height-md` token holding 40 as a literal → only Material 3 ships that; alias the shared step, so button and field move together.
- An icon-only button drawn 32 by 32 → bind its width and minimum height to the same `md` step, so the square holds when the step moves.
- An accordion header with a raw minimum height of 48 → bind it to the control-height step of 48 (Carbon's large accordion and Workday's `size.lg`, "expandable triggers" ([system `size.json`](https://raw.githubusercontent.com/Workday/canvas-tokens/main/packages/canvas-tokens/src/tokens/dtcg/system/size.json)), are both 48); a list row of 56 that matches no step → a size primitive, or a component token aliasing one.
- A fixed height on a button whose label wraps at 200% text → the label is clipped; write the step as a minimum height.

**Accessibility**
- [required] A height is a minimum, in rem (code-standard rule 54); WCAG 1.4.4, 1.4.12 and 2.5.8 as [button: button sizes](../ui/components/button.md#button-sizes) applies them.

**Check**
- *Script:* figma-components-audit's scanner reports a raw `minHeight` or `maxHeight` on a component; could also flag a code component that writes a control height as `height` rather than `min-block-size`.
- *Judgement:* does every control of one step read the same variable, or does each own its number?

**Sources:** token files and component source as linked, read 2026-12-04; the rows (accordion, menu, list, table, tabs, tag, tree) read 2026-12-22. Systems agree on a shared scale and mostly on a minimum height; they split on the tier (semantic, layout, primitive, Material's component literal), and Atlassian and Fluent ship none. Figma evidence: Figma's help and plugin typings, Primer's Figma build, Spectrum's Figma snapshot, and the ten official kits (2026-12-22); Figma's sample Simple Design System is not weighed. PatternFly's variables come from a library file not identified. That Hug stops at the minimum is the maintainer's test in Figma; Figma's documentation does not say it.

## Width tokens

The widths components take (a field, a select, a combobox list, a modal, a menu, a tooltip) as tokens: their tier, their names and how Figma holds them. The values are in the [table above](#control-sizes-at-a-glance) and on each component's page: [forms: field widths](../ui/patterns/forms.md#field-widths), which also says whether presets are characters or pixels and how one reaches code; [text input](../ui/components/text-input.md#text-input); [select](../ui/components/select.md#select-dropdown) for its minimum; [combobox: list size and placement](../ui/components/combobox.md#list-size-and-placement); [modal dialog: size and scrolling](../ui/components/modal-dialog.md#size-and-scrolling); [drawer](../ui/components/drawer.md#drawers-and-side-sheets); [popover](../ui/components/popover.md#popovers) and [placement](../ui/components/popover.md#placement) for menus; [tooltip](../ui/components/tooltip.md#tooltips); [toast](../ui/components/toast.md#toasts). Screen widths are [responsive: breakpoints](responsive.md#breakpoints).

**What good looks like**
- [contested] **Which tier holds a width.** A primitive scale, with the component's code choosing the step: Paste `size-10` … `size-120`, its Modal `size60` or `size80` and its Tooltip `size30` ([Paste tokens](https://unpkg.com/@twilio-paste/design-tokens/dist/tokens.custom-properties.css), [Modal.tsx](https://raw.githubusercontent.com/twilio-labs/paste/main/packages/paste-core/components/modal/src/Modal.tsx)); Polaris `--p-width-0` … `3200` ([width.ts](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-tokens/src/themes/base/width.ts)); SLDS `--slds-g-sizing-1` … `16` ([SLDS hooks](https://unpkg.com/@salesforce-ux/sds-metadata/dist/globalStylingHooks.metadata.json)). A shared functional set: Primer `overlay.width.xsmall` … `xlarge`, 192 to 960px ([size.json5](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5)); Spectrum `container-width-*`, `container-minimum-width-*` and `container-maximum-width-*` ([layout.json](https://unpkg.com/@adobe/spectrum-tokens/src/layout.json)). A token per component: Orbit `modalSmallWidth` … `modalExtraLargeWidth` ([Orbit tokens](https://unpkg.com/@kiwicom/orbit-design-tokens@11.0.0/dist/index.js)); PatternFly `--pf-v6-c-modal-box--m-sm--sm--MaxWidth`, `--pf-v6-c-tooltip--MaxWidth` ([modal-box.css](https://unpkg.com/@patternfly/patternfly/components/ModalBox/modal-box.css)); Ant's tooltip `maxWidth` ([tooltip style](https://unpkg.com/antd/es/tooltip/style/index.js)); Material `md.comp.navigation-drawer.container.width` ([navigation drawer tokens](https://unpkg.com/@material/web/tokens/versions/latest/sass/_md-comp-navigation-drawer.scss)). Atlassian, Carbon and Fluent ship no width tokens: the numbers sit in the component ([Atlassian token names](https://unpkg.com/@atlaskit/tokens/dist/esm/artifacts/token-names.js), [Carbon `_modal.scss`](https://unpkg.com/@carbon/styles/scss/components/modal/_modal.scss), [Fluent tokens](https://unpkg.com/@fluentui/tokens/dist/index.d.ts)).
- [contested] **One width scale shared by the overlays, or a number per component.** Shared: Spectrum deprecated its tooltip and toast widths as "Consolidated into the shared" container scale ([tooltip.json](https://github.com/adobe/spectrum-design-data/blob/main/packages/tokens/src/tooltip.json)); SLDS's menus, popovers and tooltips all step on its `SIZE_*` scale, 3 to 60rem ([sizing.yml](https://github.com/salesforce-ux/design-system/blob/master/design-tokens/aliases/sizing.yml)); Chakra's tooltip, popover and dialog read its `sizes` scale ([sizes.ts](https://github.com/chakra-ui/chakra-ui/blob/main/packages/react/src/theme/tokens/sizes.ts)), which is Tailwind's container scale, 16 to 80rem ([Tailwind theme.css](https://github.com/tailwindlabs/tailwindcss/blob/main/packages/tailwindcss/theme.css)). Per component: Orbit, PatternFly and Ant name a width per component; Atlassian, Carbon and Fluent write it in the component (the tier item above).
- [strong] **Words at the shared and component tier, numbers at the primitive.** Primer `xsmall` … `xlarge`, Spectrum `small` … `3x-large`, Orbit `Small` … `ExtraLarge`; Polaris `0` … `3200`, Paste `10` … `120`, SLDS `1` … `16` (sources above).
- [strong] **The value is a literal at the shared and component tier.** Primer's overlay widths, Orbit's, PatternFly's, Ant's and Material's hold px or rem; only Spectrum's `container-maximum-width-small` (`{size-1400}`) and SLDS's one navigation hook (`var(--slds-g-sizing-15)`) alias a primitive (sources above). figma-standard rule 49 departs: it has a component token alias a semantic one (see [component token names](#component-token-names-worked-through)).
- [contested] **Where the numbers come from: grid columns, a base step, the page container, or nothing stated.** Grid columns: Carbon's modal widths "are defined as percentages of the browser but will still align to columns on the 2x grid", spanning 4, 6, 8 and 12 of 16 columns at its widest breakpoints ([Carbon modal style](https://carbondesignsystem.com/components/modal/style/)), and its popover guidance reads "If your popover exceeds four columns in width, use a modal instead" ([Carbon popover](https://carbondesignsystem.com/components/popover/usage/)); Carbon's own tooltip (288) and toast (288, 352) are plain px with no column stated ([tooltip style](https://carbondesignsystem.com/components/tooltip/style/), [notification style](https://carbondesignsystem.com/components/notification/style/)). A base step: Material's menu width "on mobile is defined as a multiple of a 56dp unit", 112 to 280 ([Material 1 menus](https://m1.material.io/components/menus.html)), still coded as `_kMenuWidthStep = 56.0` ([Flutter popup_menu.dart](https://github.com/flutter/flutter/blob/master/packages/flutter/lib/src/material/popup_menu.dart)). The page container: Bootstrap's `$modal-xl` 1140 equals its xl container and applies only from the xl breakpoint, in code with no doc ([`_variables.scss`](https://github.com/twbs/bootstrap/blob/v5.3.3/scss/_variables.scss), [`_modal.scss`](https://github.com/twbs/bootstrap/blob/v5.3.3/scss/_modal.scss)). Nothing stated: Cloudscape's modal 820 ([modal styles](https://github.com/cloudscape-design/components/blob/main/src/modal/styles.scss)), Polaris's 380, 620 and 980 ([Dialog.module.css](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Modal/components/Dialog/Dialog.module.css)), Fluent's drawer 940 ([drawer base styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-drawer/library/src/shared/useDrawerBaseStyles.styles.ts)) and Ant's drawer 378 ([Drawer.tsx](https://github.com/ant-design/ant-design/blob/master/components/drawer/Drawer.tsx)) are not multiples of 8; Atlassian's modal 968 ([width.js](https://unpkg.com/@atlaskit/modal-dialog@17.3.0/dist/es2019/internal/width.js)), Fluent's drawer 592 ([drawer](../ui/components/drawer.md#drawers-and-side-sheets)), Primer's overlay widths (the tier item above) and Spectrum's dialog widths ([modal dialog: size and scrolling](../ui/components/modal-dialog.md#size-and-scrolling)) are multiples of 8 or 16. None of these systems gives a reason.
- [contested] **Name order.** Subject, property, size: Primer `overlay.width.medium`, Material `container.width`. Property first, with a minimum or maximum: Spectrum `field-minimum-width-large`, `container-maximum-width-small`. Size before property: Orbit `modalLargeWidth`, PatternFly `--m-lg--lg--MaxWidth` (sources above).

**How**
- [required] **In Figma a width is a number variable scoped `Width and height`** (`WIDTH_HEIGHT`), one scope for both: no scope offers a width alone ([`VariableScope`](https://developers.figma.com/docs/plugins/api/VariableScope/), [Figma: variable scopes](https://help.figma.com/hc/en-us/articles/15145852043927)). It binds to `width`, `height`, `minWidth`, `maxWidth`, `minHeight` and `maxHeight` ([`VariableBindableNodeField`](https://www.figma.com/plugin-docs/api/VariableBindableNodeField/)).
- [moderate] **What official kits publish and bind.** Kits read through Figma's cloud server, one or two pages each, 2026-12-22, with Primer's build.
  - *Published.* Primer's build sends `overlay/width/xsmall` … `xlarge` (192 to 960) to the `pattern/size` collection, scoped `WIDTH_HEIGHT` ([Primer dimension.json](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/dimension/dimension.json); from [size.json5](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5) through [figmaAttributes.ts](https://raw.githubusercontent.com/primer/primitives/main/src/transformers/figmaAttributes.ts)). USWDS publishes `input/max-width` (480).
  - *Bound.* No kit binds a text field's width: USWDS leaves its Text input's raw. No kit binds a menu's own width: Carbon's menu list item binds `minWidth` to `spacing-13` (160) and keeps `maxWidth` a raw 288; Codex's menu is a raw 288, binding only its parts' sizes; Primer's `overlay/width/*` steps bind nothing read.
  - So a bound menu or field width is the toolkit's rule (figma-standard rule 29), not the kits' practice.

**Cases**
- A width variable with every scope → offered for gaps and radii; scope it to `Width and height`.
- A modal drawn at a fixed 600 while code sets `max-width: 600px` → bind `maxWidth`, fill the width, and resize the frame to check it shrinks.
- Tooltip 240, popover 320 and menu 280 each as a literal in its own component → the shared-scale systems would step all three on one scale.

**Accessibility**
- [required] A width token is a length in rem (code-standard rule 54), so a field sized by one still holds its answer when the reader raises the text size alone (WCAG 1.4.4).

**Check**
- *Script:* could list every Figma variable scoped `WIDTH_HEIGHT` and the nodes binding it, and flag a component frame whose fixed width matches a width token without binding it.
- *Judgement:* is each width a step on one scale, or a number per component?

**Sources:** token files as linked, read 2026-11-24; kits and Primer's Figma build read 2026-12-22. Systems split three ways on the tier and agree on words above numbers and on literals; Figma's documentation is the evidence for scopes and bindings.

## A Figma size schema, by consensus

For consultation, not a house rule: the control and popup sizes as an approximate consensus of the systems the owner pages read, each row naming them. No figma-standard rule adopts it.

**What good looks like**
- [contested] **The sizes, each a consensus of the systems named.** Every variable scoped `Width and height` only ([width tokens](#width-tokens)); the row's weight is its owner page's.

| Size | Consensus | Figma field | Weight | Systems |
|---|---|---|---|---|
| Control height | 24, 32, 40; 32 the default | `minHeight` | strong | Primer 24 to 48 (`control/medium/size` 32), Spectrum 20 to 64 on desktop (`base-height-medium` 32), Workday `size.md` 40, Codex `Size/32px` |
| Select minimum width | wider than it is tall | `minWidth` | strong | Fluent 250px, GOV.UK 11.5em, Spectrum 2 times the field's height |
| Menu width | minimum 112 to 160, maximum 280 to 320 | `minWidth`, `maxWidth` | contested | Material 112 and 280, Carbon 160 to 288, Fluent 138 to 300, SLDS 6rem to 20rem; Atlassian runs to 800 |
| Popover maximum width | 300 to 480 | `maxWidth` | strong | Polaris 400, Carbon 368, Radix Themes 480, Cloudscape medium 310 |

- [moderate] **Steps named in words, aliasing hidden numbered primitives.** Primer `control/medium/size` aliases `base/size/32`; Workday `size.md` aliases `{size.500}`; Spectrum `container-maximum-width-small` aliases `{size-1400}` ([height tokens](#height-tokens), [width tokens](#width-tokens)).

**How**
- [weak] **A compact mode re-points the control step.** Only Spectrum ships one as Figma modes (desktop 32, mobile 40 for `base-height-medium`, [height tokens](#height-tokens)); the [density](#density) section owns the rule.
- [weak] **No variable** for a text input's width (it fills its column), a combobox list's (the field's width) or a text area's maximum height (code, in `lh`) ([control sizes at a glance](#control-sizes-at-a-glance)).
- [weak] Binding these at all is the toolkit's rule (figma-standard rule 29), held by few kits ([height tokens](#height-tokens)).

**Sources:** each row's owner page ([button](../ui/components/button.md#button-sizes), [select](../ui/components/select.md#select-dropdown), [popover](../ui/components/popover.md#placement)), and [Primer's Figma build](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/dimension/dimension.json), read 2026-12-22. No naming consensus: Primer, Spectrum, Workday and Codex each name the step their own way, so the schema names no variable of its own.

## Density

**What good looks like**
- [required] Density is a mode: one attribute re-points spacing and control-height tokens; components do not change (code-standard rule 53).
- [weak] Type size does not change with density.
- [required] Compact never takes a target under the minimum size (WCAG 2.5.8).

**How**
- [required] A density collection writes as code-standard rule 53 says, `[data-density="compact"]`, re-pointing the spacing and sizing semantics:

```css
:root { --control-height: 2.5rem; --row-gap: var(--space-3); }
[data-density="compact"] { --control-height: 2rem; --row-gap: var(--space-2); }
```

- [weak] In Figma the mode sits on the collection that holds the control-height and spacing roles, so a variant bound to them follows; the primitives keep one mode. How Spectrum and Primer hold it is [height tokens](#height-tokens).
- [weak] Systems differ on the default: React Spectrum picks its medium or large scale "according to the device type (e.g. touch vs mouse input)" ([React Spectrum Provider](https://react-spectrum.adobe.com/react-spectrum/Provider.html)), which CSS can read as `@media (pointer: coarse)` ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/pointer)).
- [required] Density switches as code-standard rule 53 says; a project that wants a touch default records it as a ruling.
- [weak] Where density applies, and where it never should, is [visual: density modes](../ui/design/visual.md#density-modes).

**Cases**
- A dense data table and a roomy form share components → the table's container sets `data-density="compact"`; the same components follow the tokens.
- Compact shrinks icon buttons to 20px → keep the hit area at 24px or more with padding or spacing; density changes the look, not the target.
- A component hard-codes its compact height under its own attribute → move it to a token the density mode re-points; otherwise each component carries its own copy of the mode.

**Accessibility**
- [required] WCAG 2.2 2.5.8 Target Size (Minimum) ([Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)); 1.4.12 Text Spacing.

**Check**
- *Script:* tools/parity/pages.mjs could measure target sizes in each density mode; could flag a component rule keyed on a density attribute.
- *Judgement:* Does compact remove space, or remove something a reader needs?

**Sources:** React Spectrum and MDN as linked; WCAG 2.2. Sources differ on whether density follows the pointer; code-standard rule 53 keeps it an explicit mode.
