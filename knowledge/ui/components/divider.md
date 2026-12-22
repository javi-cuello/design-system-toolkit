# Divider

A divider is a thin line between two groups of content. It runs horizontal between blocks or vertical between items in a row, and may carry a short label such as "or". This page owns the divider as a component, in design, in Figma and in code. When a line is the right tool rather than space is [visual: *Grouping*](../design/visual.md#grouping-proximity-similarity-common-region-and-figure-ground) and [visual: *Quiet chrome in a dense tool*](../design/visual.md#quiet-chrome-in-a-dense-tool); borders and their contrast are [visual: *Elevation, borders, radius and shape*](../design/visual.md#elevation-borders-radius-and-shape). A separator that resizes panes is a focusable widget, owned by [sidebars: *Resizable and sticky sidebars*](../patterns/sidebars.md#resizable-and-sticky-sidebars). Separators inside a menu are [accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars). Related: [card](card.md), [breadcrumbs](breadcrumbs.md), [radio](radio.md).

```kb-facts
{
  "kind": "divider",
  "parts": [
    {"part": "horizontal divider", "element": "hr", "role": "separator", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "vertical divider", "element": "div", "role": "separator", "name": [], "aria": ["aria-orientation=vertical"], "pseudo": [], "keys": [], "focus": []},
    {"part": "labelled divider", "element": "div", "role": "separator", "name": ["aria-labelledby"], "aria": ["aria-labelledby", "aria-orientation"], "pseudo": [], "keys": [], "focus": []}
  ],
  "sources": ["https://html.spec.whatwg.org/multipage/grouping-content.html#the-hr-element", "https://www.w3.org/TR/wai-aria-1.2/#separator", "https://www.w3.org/TR/html-aria/#el-hr"]
}
```

## Overview

**Use when / don't use**
- [strong] A line between groups that space alone does not hold apart. Fluent: "A divider groups sections of content to create visual rhythm and hierarchy" ([Fluent usage](https://fluent2.microsoft.design/components/web/react/core/divider/usage)). Spectrum groups and divides "content in close proximity" ([S2 Divider](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/@react-spectrum/s2/src/Divider.tsx)). PatternFly: "visual divisions and content groupings" ([PatternFly guidelines](https://www.patternfly.org/components/divider/design-guidelines)). Space comes first ([visual: *Grouping*](../design/visual.md#grouping-proximity-similarity-common-region-and-figure-ground)).
- [moderate] Not between sections that already carry headings. The HTML spec: "There is no need for an hr element between the sections themselves" ([HTML hr](https://html.spec.whatwg.org/multipage/grouping-content.html#the-hr-element)). Fluent: "Don't underline headers with dividers" ([Fluent usage](https://fluent2.microsoft.design/components/web/react/core/divider/usage)).
- [required] Not a pane splitter: a focusable separator is a widget that owes a value and keys (WAI-ARIA 1.2 [separator](https://www.w3.org/TR/wai-aria-1.2/#separator); [sidebars](../patterns/sidebars.md#resizable-and-sticky-sidebars)).

**Anatomy**
- [strong] One line, horizontal or vertical, in a border colour at hairline weight, with space above and below it. Fluent, Material, Polaris, PatternFly and Elastic draw one line ([Fluent styles](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-divider/library/src/components/Divider/useDividerStyles.styles.ts), [Material Web](https://raw.githubusercontent.com/material-components/material-web/main/divider/internal/_divider.scss), [Polaris Divider](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Divider/Divider.tsx)).
- [strong] Optionally a label between two line segments: Fluent's content, Cloudscape's label, Material's `Horizontal/Divider with subhead` (the Material 3 kit, read 2026-12-22). The cases are [*Labelled dividers*](#labelled-dividers).

## Horizontal and vertical dividers

**Use when / don't use**
- [strong] Horizontal between stacked blocks; vertical between items in a row, such as a toolbar. PatternFly puts a vertical one in "a menu or toolbar" ([PatternFly guidelines](https://www.patternfly.org/components/divider/design-guidelines)). Fluent, Spectrum, Cloudscape and Material Compose also ship both orientations.
- [strong] Full width between unrelated sections; inset within a section. Material: "Use full width dividers to separate larger sections of unrelated content" ([Material Web docs](https://raw.githubusercontent.com/material-components/material-web/main/docs/components/divider.md)). Fluent's inset divider implies "closer relationships" ([Fluent usage](https://fluent2.microsoft.design/components/web/react/core/divider/usage)); PatternFly ships `inset` too.
- [weak] Put the divider above the group it introduces, never under its heading (Fluent: "Put the divider above the header", [Fluent usage](https://fluent2.microsoft.design/components/web/react/core/divider/usage)).

**How**
- [strong] The divider takes its spacing from the spacing scale, as a property. GOV.UK's section break comes in `m`, `l` and `xl` margins ([GOV.UK section break](https://design-system.service.gov.uk/styles/section-break/)). Elastic's `margin` runs `none` to `xxl` ([EuiHorizontalRule](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/horizontal_rule/horizontal_rule.tsx)). Fluent asks for 12px above and below.
- [strong] One hairline in a subdued border colour: Material `outline-variant`, Fluent `colorNeutralStroke2`, Polaris `border-secondary` at width `025`, PatternFly `global/border/color/default` (the PatternFly kit, read 2026-12-22).
- [contested] **Inset model.** A boolean that trims both ends (Fluent 12px, the PatternFly kit 16px). Start and end apart (Material Web `inset-start`, `inset-end`). A spacing step (PatternFly code, `insetNone` to `inset3xl`). A fraction of the length (Elastic `size`: `full`, `half`, `quarter`).
- [contested] **Thickness.** One weight (Material, Fluent, Polaris, GOV.UK), or a ladder: Spectrum S2's `S` 1px, `M` 2px and `L` 4px ([S2 Divider](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/@react-spectrum/s2/src/Divider.tsx)). Spectrum's default is `L` in v3 and `M` in S2.
- [contested] **Emphasis.** Fluent's `appearance` offers `brand`, `default`, `strong` and `subtle` ([Fluent types](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-divider/library/src/components/Divider/Divider.types.ts)). Material, PatternFly and Polaris offer one colour.
- [moderate] A vertical divider fills the height of its flex row. PatternFly: "Vertical divider must be in a flex layout" ([PatternFly Divider](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Divider/Divider.tsx)); Fluent sets a 20px minimum height.

**Cases**
- A settings page has a rule under every heading and another above the next → drop the rules. Headings and space already part the sections.
- Rows in a bordered list each carry a bottom line → the last row's line doubles the box's edge. Draw lines between rows only.
- A toolbar holds three formatting buttons and two alignment buttons → a vertical divider between the groups, inset from the bar's edges.
- A 1px `div` with a background colour vanishes in Windows high contrast → draw the line as a border. Or set a system colour in forced colours.
- A rule in a card's padded body stops at the padding on one side only → inset it on both sides. Or run it edge to edge.

**Accessibility**
- [required] An `hr` is a separator by default ([HTML-AAM](https://www.w3.org/TR/html-aam-1.0/#el-hr)). A decorative one takes `role="presentation"` or `role="none"`, the only roles ARIA in HTML allows on `hr` ([ARIA in HTML](https://www.w3.org/TR/html-aria/#el-hr)).
- [contested] **Announced or hidden by default.** Material Web is decorative unless given `role="separator"` ([Material Web docs](https://raw.githubusercontent.com/material-components/material-web/main/docs/components/divider.md)). Cloudscape renders `<hr role="presentation">` ([Cloudscape divider](https://unpkg.com/@cloudscape-design/components@3.0.1441/divider/internal.js)). Fluent's guidance hides one that "only creates visual separation" ([Fluent usage](https://fluent2.microsoft.design/components/web/react/core/divider/usage)). React Aria, Spectrum, PatternFly and Fluent's component expose `separator` ([useSeparator](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/separator/useSeparator.ts)).
- [required] A vertical separator states `aria-orientation="vertical"`, since a separator is horizontal unless told (WAI-ARIA 1.2 [separator](https://www.w3.org/TR/wai-aria-1.2/#separator)).
- [required] A line that is the only cue for a group is held to WCAG 1.4.11; a decorative one is not. [visual: *Elevation, borders, radius and shape*](../design/visual.md#elevation-borders-radius-and-shape) owns how.
- [moderate] In forced colours the line takes a system colour: Material Web `CanvasText`, Spectrum S2 `ButtonBorder` ([Material Web](https://raw.githubusercontent.com/material-components/material-web/main/divider/internal/_divider.scss), [S2 Divider](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/@react-spectrum/s2/src/Divider.tsx)).

**Build**
- [required] A visual component with no script (code-standard rule 8).
- [required] No presentational attributes on `hr`: HTML makes `align`, `color`, `noshade`, `size` and `width` non-conforming ([HTML obsolete features](https://html.spec.whatwg.org/multipage/obsolete.html)). MDN draws the line with a CSS border instead ([MDN hr](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/hr)).
- [required] Orientation, inset and spacing are attributes on the root (code-standard rule 9); colour, width and margins are tokens (code-standard rule 22).
- [strong] Horizontal uses the native `hr`: Spectrum, React Aria, PatternFly, Elastic, Polaris and GOV.UK render one ([RAC Separator](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria-components/src/Separator.tsx), [GOV.UK mixin](https://raw.githubusercontent.com/alphagov/govuk-frontend/main/packages/govuk-frontend/src/govuk/core/_section-break.mixin.scss)).
- [contested] **The vertical element.** React Aria swaps `hr` for a `div` with the role and `aria-orientation`. PatternFly keeps `hr`, turns it with a class and sets no `aria-orientation` ([PatternFly Divider](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Divider/Divider.tsx)).
- [strong] In a menu or list, the separator is a list item between groups. Carbon renders `<li role="separator">` ([Carbon MenuItem](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Menu/MenuItem.tsx)), Primer `<li aria-hidden="true">` ([Primer ActionList.Divider](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionList/Divider.tsx)), PatternFly `component="li"`. HTML allows `hr` between a `select`'s options.

**Check**
- *Script* could: flag an `hr` with `align`, `size`, `width`, `color` or `noshade`. It could flag a vertical separator without `aria-orientation="vertical"`, a line drawn as a background with no forced-colours rule, and a divider right under a heading.
- *Judgement*: would space alone hold these groups apart; is the line announced only where it divides content, not just the view?

**Sources.** Fluent, Material Web, Spectrum and React Aria, PatternFly, Elastic, Polaris, GOV.UK, Cloudscape, Carbon and Primer as linked. The specs are HTML, WAI-ARIA 1.2 and ARIA in HTML. They agree on one subdued line from `hr`; they split on inset, thickness and whether it is announced.

## Labelled dividers

**Use when / don't use**
- [strong] A short word or icon in the line that names the next group or the choice it parts: Fluent's content, Cloudscape's label, Material's subhead (the Material 3 kit, read 2026-12-22). The "or" before an option set apart is [radio](radio.md#radio-buttons)'s.
- [moderate] A label that titles a section is a heading instead. Fluent keeps the text "a short indication of what's in the next section" ([Fluent usage](https://fluent2.microsoft.design/components/web/react/core/divider/usage)); the HTML spec wants no `hr` beside headings.

**How**
- [moderate] Horizontal only. Cloudscape's label is "Only supported by horizontal dividers" ([Cloudscape interfaces](https://unpkg.com/@cloudscape-design/components@3.0.1441/divider/interfaces.d.ts)); Fluent allows vertical content but sets an 84px minimum height.
- [weak] Fluent aligns the label `start`, `center` (the default) or `end`, with 12px to each line, in sentence case.

**Cases**
- `Or continue with` between a password form and social sign-in buttons → a labelled divider. The label belongs to the choice, not to a section.
- A labelled divider reads `Billing details` above a group of fields → make it a heading or a `legend`. A divider label is not a title.

**Accessibility**
- [required] A separator's children are presentational, so its text is not read as content (WAI-ARIA 1.2 [separator](https://www.w3.org/TR/wai-aria-1.2/#separator)). Fluent names the separator with `aria-labelledby` pointing at the label ([useDivider](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-divider/library/src/components/Divider/useDivider.ts)).
- [contested] **What the label is.** Fluent makes it a named `separator`. Cloudscape renders a plain `div` whose label is read as text, its two line segments drawn as spans ([Cloudscape divider](https://unpkg.com/@cloudscape-design/components@3.0.1441/divider/internal.js)).

**Build**
- [required] The label meets text contrast, WCAG 1.4.3, whatever the line's weight.
- [moderate] Two line segments either side of the label in a flex row, as Cloudscape and Fluent build it.

**Check**
- *Script* could: flag a separator that has text content and no `aria-labelledby` or `aria-label`.
- *Judgement*: is the label a joining word, or a heading in disguise?

**Sources.** Fluent's code and usage page, Cloudscape's divider package and the Material 3 kit, as linked. They agree a label sits on a horizontal line; they split on whether it names the separator or is plain text.

## In Figma

**Layers**
- [required] Auto layout, the line filling its parent's width, or its height when vertical (figma-standard rule 33).
- [required] Layers named for their role, such as `Line` and `Label`; the PatternFly kit leaves its line as `Rectangle 1` (figma-standard rule 10).
- [contested] **How the line is drawn.** Fluent, PatternFly and Elastic draw a 1px rectangle with a bound fill. Material draws a line with a bound stroke, `Schemes/Outline Variant` (the Fluent 2, PatternFly, Elastic and Material 3 kits, read 2026-12-22).

**Properties**
- [required] A label's text is a text property with its boolean directly above it. An icon's boolean sits above its swap (figma-standard rules 5 and 37). Fluent's kit carries `Text`, `Text string`, `Icon` and `20px Icon` (the Fluent 2 kit, read 2026-12-22).
- [required] Properties take the code's names (figma-standard rules 21 and 56).

**Variants and states**
- [contested] **Orientation.** Fluent's set has `Vertical` False/True, its code's boolean. PatternFly's has `Direction` Horizontal/Vertical. Material 3 ships seven loose components, such as `Horizontal/Inset` and `Vertical/Full-width` (the Fluent 2, PatternFly and Material 3 kits, read 2026-12-22).
- [contested] **Inset.** PatternFly has `With insets` False/True. Material has `Full-width`, `Inset` and `Middle-inset` components, with 16px padding. Fluent's kit has none, though its code has `inset` (the kits as above).
- [contested] **Spacing in the set.** Elastic's kit draws `Margin`, from `None - 0px` to `XX-large - 40px`, and `Size` `Full`, `Half`, `Quarter`. Fluent and PatternFly draw no margin (the Elastic, Fluent 2 and PatternFly kits, read 2026-12-22).
- [weak] Fluent's `Layout` axis, `Center (Default)`, `Start` and `End`, places the label.
- [required] No `State` axis: the divider is not interactive (figma-standard rule 35).

**Tokens**
- [required] The line's colour, its weight and any inset or margin are bound to tokens (figma-standard rule 29). Fluent binds `Stroke color` and `Content color`; Elastic binds `Borders/Base/Subdued`.
- [required] Component tokens, where the project has them, follow figma-standard rule 49: `Component/Divider/Line/color`.

**Check**
- *Script*: figma-components-audit runs the rules cited above.
- *Judgement*: does the set offer the orientations and insets the code does, and nothing more?

**Sources.** The Fluent 2, Material 3, PatternFly and Elastic kits, read 2026-12-22. They agree on a 1px bound line and a vertical form; they split on how orientation, inset and spacing are modelled. No divider page was found in the Carbon, Atlassian, Cloudscape, Codex, Primer and USWDS kits.

## Alignment with code

**Structure**
- [strong] One component for both orientations, a property between them: Fluent `vertical`, React Aria, Cloudscape and PatternFly `orientation` ([Fluent types](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-divider/library/src/components/Divider/Divider.types.ts), [Cloudscape interfaces](https://unpkg.com/@cloudscape-design/components@3.0.1441/divider/interfaces.d.ts)). Material Compose ships two, `HorizontalDivider` and `VerticalDivider`.

**Mapping**
- [required] The mapping, under code-standard rule 9 ([figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | orientation (Fluent `Vertical`, PatternFly `Direction`) | `vertical`, `orientation`; `hr`, or `div` with `aria-orientation` |
  | inset (PatternFly `With insets`) | `inset` (Fluent, Material Web, PatternFly) |
  | `Layout` (Fluent) | `alignContent` |
  | `Text string` | the label, children |
  | `Margin`, `Size` (Elastic) | `margin`, `size` |

**States**
- [required] The browser sets none: a separator that takes no focus answers no pointer, so it has no state frame (figma-standard rule 51).

**Differences**
- [weak] Fluent's kit draws no `appearance` and no `inset`, though its code has both; figma-standard rule 51 asks such a departure to be recorded.
- [weak] Fluent's kit names `Layout` what its code calls `alignContent`; figma-standard rule 21 departs and takes the code's name.

**Check**
- *Script*: the component contract lists the orientation and inset axes beside the attributes. A value with no partner on the other side is a finding unless *Differences* names it (design-code-parity).
- *Judgement*: does each axis in Figma name the code's prop?

**Sources.** Fluent, Cloudscape, PatternFly and Material Compose code, against the kits read above.

## In code

**Element**
- [strong] `hr` for horizontal, carrying the separator role with no ARIA ([*Horizontal and vertical dividers*](#horizontal-and-vertical-dividers), Build).
- [weak] React Aria's `Separator` renders `hr` by default and a `div` when vertical ([RAC Separator](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria-components/src/Separator.tsx)).

**Props**
- [strong] Orientation and inset: Fluent `vertical` and `inset`, PatternFly `orientation` and `inset`, Material Web `inset`, `inset-start` and `inset-end`.
- [contested] **Weight and emphasis.** Spectrum `size` (S, M, L); Fluent `appearance`; Polaris `borderColor` and `borderWidth`; Material and PatternFly have none.
- [weak] PatternFly's `component` picks `hr`, `li` or `div`, and its `role` sets `separator` or `presentation` on the forms that are not `hr`.

**Check**
- *Script*: a test renders each orientation and asserts the role and `aria-orientation`.
- *Judgement*: does each prop in code match an axis in Figma, word for word?

**Sources.** React Aria, Fluent, PatternFly, Material Web, Spectrum and Polaris sources as linked; they agree on `hr` for horizontal and split on vertical and weight.
