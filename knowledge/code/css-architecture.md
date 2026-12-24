# CSS architecture

How a stylesheet is organised so it stays cheap to change: the cascade and specificity, cascade layers, selectors that stay local, custom properties, variants, sizes and states as custom properties, interaction states, nesting, naming, modern colour, font smoothing and rendering, Sass modules, file organisation, dead CSS and utilities. It serves code-standard rules 4, 5, 6, 9, 10, 17, 22, 38, 39, 44, 46, 50 and 60, and the design-standard principles *as little as possible, and no simpler* (one rule per decision) and *consistent, not uniform* (one way to write a thing). Tokens and theming are [tokens.md](tokens.md)'s; breakpoints and intrinsic layout are [responsive.md](responsive.md)'s; logical properties and mirroring are [i18n.md](i18n.md#logical-properties-and-mirroring)'s; focus styling is [accessibility.md](accessibility.md)'s; which features need a fallback is [browser-support.md](browser-support.md)'s.

**Implements:** [visual](../ui/design/visual.md)'s states, colour and consistency of the system, and the styling half of every pattern's Build part.

## The cascade and specificity

Code-standard rule 4 settles a conflict by layer order, and code-standard rule 44 a tie of equal specificity, within a sheet or across two.

**What good looks like**
- [moderate] Selectors inside a layer stay at low, even specificity, so the later rule in the same layer wins for a reason someone can read.

**How**
- [required] The cascade's sorting order is [CSS Cascade 5](https://www.w3.org/TR/css-cascade-5/#cascade-sort)'s. Layers come before specificity, which is why code-standard rule 4 can retire specificity as a tool.
- [required] Specificity is three columns, ID, CLASS, TYPE, compared left to right; "the selector with the greater value in the ID column wins no matter what the values are in the other columns" ([MDN Specificity](https://developer.mozilla.org/en-US/docs/Web/CSS/Specificity); [Selectors 4: specificity](https://drafts.csswg.org/selectors-4/#specificity-rules)). So no ID selectors in a stylesheet; an attribute selector `[id="x"]` weighs a class if one is ever needed.
- [weak] Keep every selector in a layer near the same weight: one custom element, one attribute, one state. A selector that needs a second class to win is in the wrong layer.

**Cases**
- A component's width works in the workbench and breaks in the application → look for a second rule at the same specificity in a sheet loaded in a different order; state the value in one place, because the winner is whichever file happened to load last.
- A reviewer adds `.card.card` to beat a page rule → move the page rule into the layer it belongs in, or give the component a knob (code-standard rule 38); doubled selectors are an arms race MDN advises against ("use this sparingly, if at all", [MDN, specificity](https://developer.mozilla.org/en-US/docs/Web/CSS/Specificity)).
- An element selector in a legacy base outranks a component class (`input:not([type=…])` repeated) → the legacy base goes into its own early layer; see the migration candidate in [candidates.md](candidates.md).

**Accessibility**
- [required] A style that loses the cascade silently can drop a focus ring or a `[hidden]` rule: code-standard rule 17 (`hidden` beats the stylesheet) and code-standard rule 40 (`outline: 0`, not `none`). WCAG 2.2 2.4.7 Focus Visible.

**Check**
- *Script:* `tools/css-lint/lint.mjs` gates *layers* (code-standard rule 4) and *`!important`*; could flag an ID selector and two same-specificity rules in different sheets setting one property on one element.
- *Judgement:* When two rules meet on one element, can you say which wins without running the page?

**Sources:** [CSS Cascade 5](https://www.w3.org/TR/css-cascade-5/); [MDN Specificity](https://developer.mozilla.org/en-US/docs/Web/CSS/Specificity), which recommends "cascade layers and using low weight specificity throughout your CSS". The sources agree.

## Cascade layers

**What good looks like**
- [required] The layer order is declared once, at the top of the entry file, before any rule (code-standard rule 4).
- [required] `!important` appears only where its inverted order is the point, and then with a comment (code-standard rule 4).

**How**
- [required] **Order.** code-standard rule 4 names the order; a project's existing order wins, such as a `base` layer between reset and layout. Declare it in a file of its own so the order exists before anything is in it:

```css
@layer tokens, reset, layout, components, utilities;
```

- [required] **Later wins.** "For normal rules the declaration whose cascade layer is last wins" ([CSS Cascade 5 §6.1](https://www.w3.org/TR/css-cascade-5/#layering)), so a one-attribute utility beats a three-part component selector with no `!important`.
- [required] **Unlayered beats layered.** "Styles that are not defined in a layer always override styles declared in named and anonymous layers" ([MDN `@layer`](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer)). A file someone forgot to layer outranks the whole system, which is why code-standard rule 4 refuses it.
- [required] **`!important` inverts** ([CSS Cascade 5, importance](https://www.w3.org/TR/css-cascade-5/#importance)). MDN: "The order of precedence among important rules is the inverse of normal rules", and "all important declarations within CSS layers take precedence over any important declarations declared outside of a layer" ([MDN `@layer`](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer)). An `!important` in the reset therefore beats everything after it, important or not.
- [strong] **In Sass**, `@use` cannot sit inside `@layer`; load a partial into a layer with `@include meta.load-css("base/reset")` inside the layer block, as the frontend-build scaffold's entry file does.

**Cases**
- A reset says `[hidden] { display: none !important }` and a `<noscript>` style tries to show tab panels without script → the reset's important declaration wins over every later layer and over the unlayered override, so the panels stay unreachable. Drop the `!important` (a layered `[hidden]` rule is what code-standard rule 17 asks for); better still, ship the panels visible and let the script hide them, so no override is needed ([javascript: progressive enhancement](javascript.md#progressive-enhancement)).
- A page rule written at a component's own selector wins in one build and loses in another → the sheets were unlayered and load order decided; declare the layers, and the page rule loses everywhere, which is what code-standard rule 4 means it to do. The variant the page wanted becomes an attribute or a knob (code-standard rule 38).
- A row says `> * { flex: 1 }` in the page layer and a child component that must not grow loses with `flex: none` on its own root → see the knob candidate in [candidates.md](candidates.md); a layer's `> *` reaches a component's root.
- Reduced motion needs to beat every component's transition → this is the one `!important` the gate allows, inside the `prefers-reduced-motion` block.

**Accessibility**
- [required] WCAG 2.2 2.2.2 Pause, Stop, Hide is why the reduced-motion `!important` exists.
- [moderate] 2.3.3 Animation from Interactions (AAA) is the further reason, at AAA. code-standard rule 17 for `[hidden]`.

**Check**
- *Script:* `tools/css-lint/lint.mjs` gates *layers* (every top-level statement of the compiled sheet is a layer, keyframes or a face) and *`!important`* (none outside a reduced-motion block).
- *Judgement:* Is every `!important` one whose inverted order you wanted?

**Sources:** [CSS Cascade 5](https://www.w3.org/TR/css-cascade-5/#layering), [MDN `@layer`](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer). The sources agree; nothing unlayered is code-standard rule 4.

## Selectors that stay cheap and local

A component's selectors follow code-standard rule 5.

**What good looks like**
- [weak] A selector names what the element is (a custom element, an attribute, an ARIA state), not where it happens to sit.
- [moderate] Specificity is lowered on purpose with `:where()`, not raised by accident.

**How**
- [required] **Child, not descendant.** `ds-card > header` stops at the card's edge; `ds-card header` reaches into every component nested in it (code-standard rule 5).
- [required] **`:where()` and `:is()`.** "`:where()` always has 0 specificity, whereas `:is()` takes on the specificity of the most specific selector in its arguments" ([MDN `:where()`](https://developer.mozilla.org/en-US/docs/Web/CSS/:where); [Selectors 4: `:is()`](https://drafts.csswg.org/selectors-4/#matches), [`:where()`](https://drafts.csswg.org/selectors-4/#zero-matches)). Use `:where()` in the reset and base so any component rule overrides it; use `:is()` only to shorten a list whose weight you want.
- [required] **`@scope`** bounds a rule set between a root and a limit (`@scope (.article-body) to (figure)`, the "donut scope") and adds *scope proximity* to the cascade ([MDN `@scope`](https://developer.mozilla.org/en-US/docs/Web/CSS/@scope)). Its limits: it "does not completely isolate" styles (MDN `@scope`; inheritance crosses it); bare selectors inside it get zero specificity; `&` specificity differs by engine; it is Baseline 2026, newly available. And a rule inside `@scope (body)` cannot match a state kept on `<html>` (code-standard rule 60).

- [required] **A boolean attribute is selected by its presence.** HTML makes a boolean attribute true when present and false when absent, and does not allow the values `true` and `false` on it ([HTML, boolean attributes](https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#boolean-attributes)). So `[open]` is the selector, and a sheet that needs `[open]:not([open="false"])` is reading markup that writes the string; fix the markup, which drops the attribute when false. A `data-*` or `aria-*` attribute is a string and may hold `"false"`.

Hook names are global: code-standard rule 39.

**Cases**
- A theme toggle stores `data-view` on `<html>` and the dashboard's rules live in `@scope (body)` → they compile and match nothing (code-standard rule 60); keep the state inside the scope or move those rules out of it.
- A wrapper named `[data-content]` styles its descendants and repaints a modal's body → scope the rule to a child combinator, or rename (code-standard rule 39).
- A block moves from the sidebar to the header and loses its styles → the old selector named its parent; grep the compiled sheet for the old home in the same change (code-standard rule 50).
- A reset needs `a:not([class])` to leave component links alone → `:where(a:not([class]))` keeps it at zero so it never competes.

**Accessibility**
- [required] Styling off ARIA state (`[aria-current="page"]`, `[aria-expanded="true"]`) keeps the look and the announced state one fact: code-standard rule 64, code-standard rule 9.

**Check**
- *Script:* `tools/css-lint/lint.mjs` gates *own parts* (code-standard rule 5) and *a hook name reaches only its own* (code-standard rule 39) on the compiled sheet. Could flag a rule inside `@scope` that names `:root` or `html`.
- *Judgement:* If this block moved to another parent, which of its rules would stop matching?

**Sources:** MDN as linked. `@scope` is new; child combinators stay the default (code-standard rule 5), and `@scope` is used only where a donut boundary is the point, under the support floor of code-standard rule 68.

## Custom properties

What a caller may change is code-standard rule 38's, and a dimension a page takes from the design code-standard rule 46's.

**What good looks like**
- [weak] Every design value a component reads is a custom property from the token layer ([tokens.md](tokens.md)).

**How**
- [required] **Scope is the selector, and they inherit.** "The selector given to the ruleset… defines the scope in which the custom property can be used", and an unregistered property "always inherits the value of its parent" ([MDN, Using custom properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties); [CSS Variables: defining custom properties](https://drafts.csswg.org/css-variables-1/#defining-variables)). Inheritance ignores layers, which is what lets a page change a component it cannot out-rank.
- [required] **A knob**, code-standard rule 38 written out:

```css
ds-modal > [data-body] { padding: var(--modal-body-pad, var(--space-5)); }
.settings ds-modal { --modal-body-pad: var(--space-3); }
```

- [required] **Fallbacks** are for "the case where the browser supports CSS custom properties" and the variable "isn't defined yet or has an invalid value" ([MDN, Using custom properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties)). A second fallback nests: `var(--a, var(--b, 1rem))` ([CSS Variables, using cascading variables](https://www.w3.org/TR/css-variables-1/#using-variables)).
- [required] **An invalid substitution is silent** ([CSS Variables, invalid at computed-value time](https://www.w3.org/TR/css-variables-1/#invalid-at-computed-value-time)). An undefined `var()` with no fallback is "an invalid var() substitution", and "the initial or inherited value of the property is used"; nothing errors ([MDN, Using custom properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties)). This is what a renamed token does.
- [required] **`@property`** registers a type, an initial value and whether it inherits; it is what makes a custom property animatable ([MDN `@property`](https://developer.mozilla.org/en-US/docs/Web/CSS/@property), Baseline 2024; [CSS Properties and Values API: `@property`](https://www.w3.org/TR/css-properties-values-api-1/#at-property-rule)). Register only a property you animate or must type.

**Cases**
- A page grid is re-derived by `max(…, (100% - …) / 2)` arithmetic in five places → one container component and one `--page-width` property (code-standard rules 11 and 46); five copies agree until the grid changes.
- A token is renamed and three sheets keep the old name → each declaration silently falls back; `tools/tokens/check.mjs` flags a `var(--x)` with no fallback that nothing defines.
- A parent component holds disabled children and both dim → the parent sets `--dim: 1` on its children (code-standard rule 62), a knob in the direction of the child.
- A page needs a tighter modal → it sets `--modal-body-pad`, never a rule at the modal's selector, which would lose to the components layer anyway.

**Accessibility**
- [required] A knob that reaches a focus ring's offset or a target's size must keep its floor: WCAG 2.2 2.4.11 Focus Not Obscured (Minimum), 2.5.8 Target Size (Minimum). code-standard rule 38.

**Check**
- *Script:* `tools/tokens/check.mjs` (a `var()` with no fallback and no definition); `tools/css-lint/lint.mjs` *a layout container is a component* (code-standard rule 11).
- *Judgement:* Is each knob something a caller has actually needed, or one added in case?

**Sources:** [MDN, Using custom properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties), [MDN `@property`](https://developer.mozilla.org/en-US/docs/Web/CSS/@property). The sources agree.

## Variants, sizes and states as custom properties

A component with several axes (variant, size, shape, state) is styled by one base rule per part that reads custom properties, and by axis rules that only set them. The axis is an attribute or a state pseudo-class (code-standard rule 9), each rule weighs the same (code-standard rule 44), and a caller overrides through a public property (code-standard rule 38).

**What good looks like**
- [strong] **An axis rule sets only custom properties; one base rule per part reads them.** Material Web's button reads `var(--_container-color)` and its hover and pressed siblings in one shared sheet, and each variant's sheet only declares `--_*` on `:host` ([Material Web `_shared.scss`](https://github.com/material-components/material-web/blob/main/button/internal/_shared.scss)); Spectrum CSS's size classes set only `--spectrum-button-sized-*` (height, font size, paddings, icon size) and one base block reads them ([Spectrum CSS button](https://github.com/adobe/spectrum-css/blob/main/components/button/index.css)); Radix Themes' size classes set only `--base-button-height` and its kin, read by one rule ([Radix Themes `base-button.css`](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/_internal/base-button.css)); Web Awesome's variant rule sets nine `--wa-color-*` properties and its size rule only `font-size` ([Web Awesome variants](https://github.com/shoelace-style/webawesome/blob/next/packages/webawesome/src/styles/component/variants.styles.ts)). Axes then add, never multiply: five sizes and four variants are nine rules, not twenty.
- [moderate] **A size that is several values is a bundle of properties, or one value the rest derive from.** Spectrum CSS and Carbon set a bundle per size (Carbon's `--cds-layout-size-height-*`, re-pointed by `.cds--layout--size-sm`, [Carbon `_layout.scss`](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/utilities/_layout.scss)); Web Awesome sets only `font-size` and derives height in `em` (Web Awesome variants, as linked). Both avoid a rule per size per part.

**How**
- [contested] **A public name for callers, a private one for the component.** Material Web publishes `--md-filled-button-*` for callers ([Material Web theming](https://github.com/material-components/material-web/blob/main/docs/theming/README.md)) and maps it to its private `--_*`; Spectrum CSS's base reads `var(--mod-*, var(--spectrum-*))`, so a caller's `--mod-*` wins over the system's value (Spectrum CSS button, as linked). Web Awesome and Open Props keep one name, private by convention (`--_accent`, `--_size` in [Open Props buttons](https://github.com/argyleink/open-props/blob/main/src/extra/buttons.css)). Two names keep a caller's value from being overwritten by the component's own axis rules; one name is less to document.
- [moderate] **An inherited property leaks into a nested component.** Custom properties inherit ([Custom properties](#custom-properties)), so a value an outer button sets reaches a button inside it. Radix Themes resets its margin properties on the button "to avoid inheriting them from a higher component" ([Radix Themes `button.css`](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/button.css)), and Material Web re-declares its private `--_*` on every `:host` (Material Web `_shared.scss`, as linked). A component declares every private property it reads on its own root, from a default, so nothing arrives from an ancestor.
- [moderate] **Axis selectors weigh nothing.** Radix Themes and Primer React wrap each modifier in `:where()` (`&:where(.rt-r-size-1)`, `&:where([data-notification-indicator='button'])`), so every axis rule is the base rule's weight and source order or a layer decides ([Radix Themes `base-button.css`](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/_internal/base-button.css), [Primer `ButtonBase.module.css`](https://github.com/primer/react/blob/main/packages/react/src/Button/ButtonBase.module.css)). Chained classes climb instead: Spectrum CSS reaches (0,3,0) on some rules. How `:where()` and `:is()` weigh is in [Selectors that stay cheap and local](#selectors-that-stay-cheap-and-local); the layer order and `!important`'s inversion are in [Cascade layers](#cascade-layers).
- [moderate] **Print the stem once.** Nest the axis rules under the base so the component's selector is written once and each axis adds only its own condition (`&:where(.rt-r-size-1)` in Radix Themes, `&:where(...)` in Primer, as linked). A nested `&` weighs as `:is()` ([Nesting](#nesting)), so `:where()` inside keeps the axis at zero.
- [weak] **A selector names the part, not the path to it.** Web Awesome tells callers to target `::part(icon)` "rather than implicit selectors, such as `.button > div > span + .icon`, that are much more fragile" ([Web Awesome customizing](https://github.com/shoelace-style/webawesome/blob/next/packages/webawesome/docs/docs/customizing.md)). The same holds inside a component: a rule on the part itself survives a wrapper added around the label; a chain that spells every level from the root does not, and each level adds (0,1,0).

**Cases**
- A button has five sizes, two shapes and four states, and one rule per combination → forty rules for eleven decisions; a base rule per part reads private properties for height, padding, radius and state, and five size rules, two shape rules and four state rules set them.
- A caller sets a button's background property on a toolbar, and a menu button inside the toolbar's popover turns the same colour → the property inherited; the component declares its private property on its own root from the public one, and the caller scopes the public one to the buttons it means.
- A variant rule written as `ds-button[variant="primary"][size="s"]:hover` beats a page's override → put the axes in `:where()` and set properties, so the page's single-class rule wins by layer.
- A list item with leading, trailing and three optional parts grows a rule for each mix of them → each part's presence sets its own property or is selected alone; a selector holding eight `:not()` terms is a cross product.

**Accessibility**
- [required] In this pattern the state rule is where the property changes, so it sits on the state's own selector: `ds-button > button:disabled { --_state: 0; }`, `[aria-pressed="true"] { --_bg: var(--bg-selected); }`. The colour and the announced state then change in one step, and a stand-in class would let them part (code-standard rule 9).
- [moderate] **`display: contents` stays off form controls and elements whose semantics matter.** CSS Display 3 warns that `display: contents` is "not implemented correctly in major browsers", and that using it "can prevent accessibility tools from accessing the element" semantics ([CSS Display 3, box generation](https://www.w3.org/TR/css-display-3/#box-generation)); MDN: "Current implementations in some browsers will remove from the accessibility tree any element with a display value of contents" ([MDN `display`](https://developer.mozilla.org/en-US/docs/Web/CSS/display)). A wrapper part added for layout uses grid or flex on the parent instead.

**Check**
- *Script:* a rule whose selector is only the host and its axis attributes holds only custom-property declarations; every private property read is declared on the root (`tools/tokens/check.mjs` already flags a `var()` that nothing defines); the highest specificity per rule; selector bytes as a share of the sheet. Could flag `display: contents` on an element with a role, a label or a form control.
- *Judgement:* Does each axis rule add a decision, or repeat one for another axis's value?

**Sources:** Material Web, Spectrum CSS, Radix Themes, Web Awesome, Carbon, Primer React and Open Props as linked (read 2026-12-23). Material Web is in maintenance mode, so its sheets show a shape, not a library to adopt. Sources disagree on one name or two; no source sets a rule count or byte budget.

## Interaction states

**What good looks like**
- [required] States are code-standard rule 9's; selected, pressed, current and expanded are their ARIA attributes, never a class a script toggles.
- [weak] Hover and pressed are one overlay whose strength is a state token, so every surface and variant gets them without a rule each.
- [moderate] Hover is written for devices that hover; focus is [interaction: interaction states](../ui/design/interaction.md#interaction-states)'s.
- [weak] It implements [interaction: interaction states](../ui/design/interaction.md#interaction-states).

**How**
- [weak] **One overlay.** The component mixes its surface with its on-surface colour by a custom property the states set; the opacities are the design's state tokens ([MDN `color-mix()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix)):

```css
ds-button > button { background: color-mix(in oklch, var(--bg), var(--on-bg) calc(var(--state, 0) * 100%)); }
@media (hover: hover) { ds-button > button:hover:not(:active) { --state: var(--state-hover-opacity); } }
ds-button > button:active { --state: var(--state-pressed-opacity); }
```

- [required] **Hover inside `@media (hover: hover)`** ([MDN `hover`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/hover)), so a tap on a touch screen leaves no hover behind; `:not(:active)` lets pressed win by selector rather than by load order (code-standard rule 44).
- [required] **Selected is the ARIA attribute**: `[aria-selected="true"]`, `[aria-pressed="true"]`, `[aria-current="page"]`, `[aria-expanded="true"]`, or `:checked` on a native control. Styling the attribute the reader's software announces means the look and the announcement cannot disagree, and the script sets one thing (code-standard rule 64 for `aria-current`).
- [required] **Focus** is `:focus-visible` with the ring mixin ([accessibility: visible focus](accessibility.md#visible-focus)); **disabled** is the control's own `:disabled` or `[aria-disabled="true"]`, takes no hover or pressed overlay, and the dim is the host's once ([tokens: the disabled opacity, once](tokens.md#the-disabled-opacity-once), code-standard rule 62).
- [weak] A state the design does not draw is reported, not invented ([figma handoff: states the design lacks](figma-handoff.md#states-the-design-lacks)); the axis-to-selector mapping is [figma handoff: variants to attributes](figma-handoff.md#variants-to-attributes).

**Cases**
- `.is-active` and `.is-hovered` classes toggled by a script → `[aria-selected="true"]` and `:hover`; the class could drift from the state, the attribute cannot.
- Each variant (primary, neutral, danger) restates its hover colour → one overlay over `--bg`; the variant sets `--bg` and `--on-bg` only.
- A row stays highlighted after a tap on a phone → move the hover rule into `@media (hover: hover)`.
- `:active` is declared before `:hover` and pressed never shows → `:hover:not(:active)`, so the order stops mattering.
- A disabled button still darkens on hover → exclude it: the overlay rules match `:enabled`, or the disabled rule resets `--state: 0`.

**Accessibility**
- [required] WCAG 2.2 1.4.11 Non-text Contrast for selected and focus states, 2.4.7 Focus Visible, 1.4.1 Use of Color (selected carries a second cue). Hover is supplementary under 1.4.11.
- [required] code-standard rules 9, 44, 62 and 64.

**Check**
- *Script:* could force `:hover`, `:active` and `:focus-visible` in a headless browser and fail an element whose computed background does not change or does not resolve to the state token, and flag a `:hover` rule outside `@media (hover: hover)` and a `class` toggled in a click handler that mirrors an ARIA state.
- *Judgement:* Is each state visible on every surface the component sits on, and is selected seen without hovering?

**Sources:** MDN as linked; the overlay mechanism is Material's state layer ([Material tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/latest/sass/_md-sys-state.scss)). Systems differ on the opacities, so the mechanism is Material's and the project's tokens supply the figures.

## Nesting

**What good looks like**
- [weak] Nesting expresses a state, a condition or one child step; never the DOM's structure.
- [strong] **Shipping systems cap nesting depth with a lint**, and no spec does: CSS Nesting allows nesting "in as many levels as you desire", noting only that more levels multiply the desugared selectors ("three levels of nesting, each with three selectors in their lists, produced 27 desugared selectors") ([CSS Nesting Module](https://www.w3.org/TR/css-nesting-1/)). stylelint's [`max-nesting-depth`](https://stylelint.io/user-guide/rules/max-nesting-depth/) has no default value and is not in `stylelint-config-standard`; its example is "limit nesting to `2` levels, so that nested rules stay readable".
- [contested] **Two levels or three.** GOV.UK's [`stylelint-config-gds`](https://github.com/alphagov/stylelint-config-gds/blob/main/css-rules.js) sets `max-nesting-depth: 2`, ignoring blockless at-rules and pseudo-classes ("Disallow deep nesting"; only exceptions such as `.js-enabled` should nest). Primer's [`stylelint-config`](https://github.com/primer/stylelint-config/blob/main/index.js) sets 3; [Airbnb's CSS guide](https://github.com/airbnb/css): "Do not nest selectors more than three levels deep!"; [Sass Guidelines](https://sass-guidelin.es/#selector-nesting) recalls the film-named rule against deep nesting ("against nesting more than 3 levels deep") and goes further: "avoid selector nesting as much as possible", except pseudo-classes, pseudo-elements, state classes and contextual selectors.

The compiled selector is what code-standard rule 5's lint reads.

**How**
- [weak] CSS nesting is native; Sass nesting compiles the same way. The reason to keep it shallow was never the syntax: nesting encodes the DOM into the stylesheet, so moving an element breaks rules that never named it.
- [required] A nested `&` has the specificity of `:is()`, "calculated using the highest specificity in the associated selector list" ([MDN, Using CSS nesting](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_nesting/Using_CSS_nesting); [CSS Nesting: the nesting selector](https://drafts.csswg.org/css-nesting-1/#nest-selector)). Nesting under a list with one heavy selector raises every child.
- [required] "If a nested CSS rule is invalid then all of the enclosed styles will be ignored" ([MDN, Using CSS nesting](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_nesting/Using_CSS_nesting)), so a typo in a nested selector drops a block without a word ([CSS Nesting](https://www.w3.org/TR/css-nesting-1/#syntax)).

```scss
ds-card {
  padding: var(--space-4);
  &:hover { … }              // state
  @include bp.from(bp.$md) { … } // condition
  > h3 { … }                 // one child step (code-standard rule 5)
}
```

**Cases**
- `.body .title` nested inside a card → flatten to a child step or an attribute on the part; the nested form is a descendant selector once compiled.
- `&__element` concatenation in a class-named project → refuse it: the compiled class exists nowhere in the source, so grepping for it finds the markup and not the CSS.
- `&:hover [data-x]` passes review in source and fails the lint → it compiles to a descendant selector; write `&:hover > [data-x]`.

**Accessibility**
- [required] No criterion bears directly; a nested rule that silently drops can remove focus or `[hidden]` styling (code-standard rules 17 and 40).

**Check**
- *Script:* `tools/css-lint/lint.mjs` *own parts* on the compiled sheet.
- *Judgement:* Does every nested rule describe a state, a condition or one child?

**Sources:** [MDN, Using CSS nesting](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_nesting/Using_CSS_nesting); the CSS Nesting Module, stylelint, GOV.UK and Primer lint configs, Airbnb and Sass Guidelines as linked (read 2026-11-17). No spec sets a nesting depth; the lint configs split between 2 and 3.

## Naming

A component, its variants and states, its hooks, its attribute names and the renames that avoid a collision follow code-standard rules 6, 8, 9 and 10.

**How**
- [required] **Custom elements and attributes.** `<ds-button appearance="primary"><button>` names the component and its variant with no class at all; a custom element needs a hyphen and needs no script to be styled (code-standard rule 8).
- [required] **A class convention is a stated choice.** A project that names by class (`.ds-block`, `.ds-block__part`) records it as a ruling in its rulings log, `decisions.md` (or the context document's §6 where there is none). The rules still hold under it: one block per file naming only its own parts (code-standard rule 5), state as a pseudo-class (code-standard rule 9), hooks as attributes (code-standard rule 6). The *own parts* gate reads either shape (`styles` in `snapshot.config.json` says which).
- [required] **Utility classes:** the two code-standard rule 6 allows, and no others ([Utilities](#utilities)).

**Cases**
- A design hands over `Size=Large, State=Hover, Disabled=True` → `<ds-x size="large">` with `:hover` and the inner control's `disabled` (code-standard rules 9 and 62); a `state="hover"` attribute would let a template claim a state the control is not in.
- A test finds the submit button by `.btn-primary` → give it `data-submit`; a restyle should never break a test.
- A new component wants `align="center"` → choose `justify` or `placement`; browsers centre text on any element carrying `align`.

**Accessibility**
- [required] Native semantics carry the accessibility: WCAG 2.2 4.1.2 Name, Role, Value. code-standard rules 8, 9 and 18.

**Check**
- *Script:* `tools/css-lint/lint.mjs` gates *a state is a pseudo-class, disabled the control's own* (code-standard rule 9) and *no presentational attribute as a variant* (code-standard rule 10).
- *Judgement:* Could a template put this element in a state it is not in?

**Sources:** WHATWG [custom elements](https://html.spec.whatwg.org/multipage/custom-elements.html) and [presentational hints](https://html.spec.whatwg.org/multipage/rendering.html#presentational-hints). BEM and similar class methods are widespread; code-standard rule 6 prefers elements and attributes, and a class convention is a project's stated ruling.

## Modern colour

**What good looks like**
- [required] Derived colours (a translucent fill, a hover tint) are computed from a token in CSS, not typed as a second literal (code-standard rule 22).
- [weak] Derivation happens in a perceptual space (OKLCH or Oklab).

**How**
- [required] **`oklch()`** expresses a colour in Oklab with polar chroma and hue; `L` "is the perceived lightness" ([MDN `oklch()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch), Baseline widely available since May 2023; [CSS Color 4: `oklch()`](https://drafts.csswg.org/css-color-4/#specifying-oklab-oklch)). Generating ramps is the `oklch-color-scale-system` skill's job.
- [required] **`color-mix()`** mixes two colours in a stated space, Oklab by default ([MDN `color-mix()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix), widely available since May 2023; [CSS Color 5: `color-mix()`](https://drafts.csswg.org/css-color-5/#color-mix)): `color-mix(in oklab, var(--brand) 80%, black)`.
- [required] **Relative colour** takes channels from an origin colour, custom properties included ([MDN, relative colours](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_colors/Relative_colors); [CSS Color 5: relative colours](https://drafts.csswg.org/css-color-5/#relative-colors)): `oklch(from var(--brand) l c h / 50%)`. Guard it with `@supports (color: oklch(from red l c h))`; MDN warns Safari's first implementation used an older draft.
- [required] Prefer a token the design names over a derivation the design never drew; derive only where the design's own state model is a formula (a focus ring tint, a hover overlay) (code-standard rule 24).

**Cases**
- A focus ring is the accent at 40% → `color-mix(in oklab, var(--accent) 40%, transparent)` or a relative colour with alpha; one source, so the ring follows a theme change.
- Sass `darken($brand, 10%)` in a legacy sheet → replace with `color-mix()` on the token; Sass's HSL maths is not perceptual and cannot read a custom property.
- A design has a hover token and the code computes a tint instead → use the token; a derivation that disagrees with the design is a parity difference.

**Accessibility**
- [required] A derived colour must still meet contrast: WCAG 2.2 1.4.3 Contrast (Minimum), 1.4.11 Non-text Contrast. Measure the computed result, not the token pair; see the opacity candidate in [candidates.md](candidates.md).

**Check**
- *Script:* `tools/css-lint/lint.mjs` *literal is a token* and *literal reason* (code-standard rule 22) catch a typed colour; could flag `darken()`/`lighten()` in Sass.
- *Judgement:* Does the design name this colour, or is the code inventing a step?

**Sources:** MDN as linked. The sources agree; preferring the design's token over a derivation applies code-standard rule 24.

## Font smoothing and rendering

**What good looks like**
- [contested] Body text keeps the platform's own smoothing: no `-webkit-font-smoothing: antialiased` on `html` or `body`. Zach Leatherman: "defer to browser and platform defaults" and "only use `font-smooth` overrides sparingly and as a last resort" ([zachleat.com](https://www.zachleat.com/web/font-smooth/)); Dmitry Fadeyev: "for main portions of text where readability is paramount please leave the default setting alone" ([usabilitypost](http://usabilitypost.com/2012/11/05/stop-fixing-font-smoothing/)); Primer sets none globally. Against: Carbon's type reset and GOV.UK's `govuk-typography-common` set it on all text.
- [moderate] An override, where one is used, is scoped to light text on a dark surface, the one case the sources that warn against it allow: "Feel free to use it on light text on dark backgrounds" ([usabilitypost](http://usabilitypost.com/2012/11/05/stop-fixing-font-smoothing/)); grayscale is used "to lighten text or icons that are placed on dark backgrounds" ([zachleat.com](https://www.zachleat.com/web/font-smooth/)); "it should't be used on the entire page" ([modern-normalize #19](https://github.com/sindresorhus/modern-normalize/issues/19)). Three agree, but all predate macOS 10.14, so a level lower.
- [moderate] Kerning and ligatures come from the standard properties, `font-kerning` and `font-variant-ligatures` (both Baseline widely available since January 2020, [MDN `font-kerning`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-kerning), [MDN `font-variant-ligatures`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-ligatures)), whose defaults already apply them; `text-rendering` stays `auto` ([Bocoup](https://bocoup.com/blog/text-rendering): "I'm almost always willing to defer to the browser by keeping the default text-rendering: auto intact").

**How**
- [weak] **What the two smoothing properties do.** Neither is standard ("Not part of any standard") and both only work on macOS ([MDN `font-smooth`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-smooth)). `-webkit-font-smoothing` (Chromium and Safari) takes `auto`, `none`, `antialiased` (smoothing "on the level of the pixel, as opposed to the subpixel") and `subpixel-antialiased`; `-moz-osx-font-smoothing` (Firefox) takes `auto` and `grayscale`. Windows, Linux, Android and iOS ignore both, so they cannot fix a rendering problem there.
- [moderate] **What is left to change on current macOS.** macOS Mojave (10.14) "disabled text subpixel antialiasing by default" ([WebKit r239306](https://trac.webkit.org/r239306)), and high-DPI screens make subpixel rendering "increasingly unnecessary" ([zachleat.com](https://www.zachleat.com/web/font-smooth/)). What `antialiased` still does is make text "appear lighter and thinner" (zachleat.com), so it is a weight change, not a sharpness fix.
- [weak] **The scoped override** goes on the dark surface, styled by attribute like the rest of this page, with both prefixes together:
  `[data-surface="inverse"] { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }`. Tailwind's `antialiased` utility sets the same pair ([Tailwind `utilities.ts`](https://github.com/tailwindlabs/tailwindcss/blob/main/packages/tailwindcss/src/utilities.ts)); its preflight sets neither.
- [weak] **Thin weights.** Never apply `antialiased` to light weights (300 and below) at small sizes: "It often leads to overly thin text with smaller weights" ([modern-normalize #19](https://github.com/sindresorhus/modern-normalize/issues/19)). Where light text on dark looks too heavy in a thin face, take the next weight down in the type tokens rather than thinning the rendering.
- [required] **What `text-rendering` is.** "an SVG property that is not defined in any CSS standard"; `optimizeLegibility` "enables kerning and optional ligatures" and trades rendering speed for it ([MDN `text-rendering`](https://developer.mozilla.org/en-US/docs/Web/CSS/text-rendering); [SVG 2: `text-rendering`](https://svgwg.org/svg2-draft/painting.html#TextRenderingProperty)).
- [moderate] **Its cost.** MDN: `optimizeLegibility` is "not recommended for typical articles due to potential performance impacts" ([MDN `text-rendering`](https://developer.mozilla.org/en-US/docs/Web/CSS/text-rendering)); Bocoup measured that "it can bog down an entire page, from initial render time to repaints", worst on Android ([Bocoup](https://bocoup.com/blog/text-rendering), 2015); Marco Arment found "effectively fatal performance problems" on mobile with long pages ([marco.org](https://marco.org/2012/11/15/text-rendering-optimize-legibility), 2012). Three agree, but the device tests are a decade old, so a level lower. Never set it on `body`; a heading that needs a discretionary ligature asks for it with `font-variant-ligatures`.

**Cases**
- A reset or framework ships `body { -webkit-font-smoothing: antialiased }` (Carbon, GOV.UK, a copied boilerplate) → remove it from `body`, keep it on the inverse surface if a reviewer on macOS finds the light text too heavy; record a project that keeps it globally as a ruling in its context document.
- A dark tooltip or banner reads bolder on a Mac than in the design → the scoped override on that surface; Primer chose the opposite for its dark tooltips (`-webkit-font-smoothing: subpixel-antialiased`, [Primer React Tooltip](https://github.com/primer/react/blob/main/packages/react/src/TooltipV2/Tooltip.module.css)), which is why the global setting is contested.
- An icon font looks heavier than its SVG source → the pair on the icon element only, as Material Web's icon does ([`_icon.scss`](https://github.com/material-components/material-web/blob/main/icon/internal/_icon.scss)).
- `text-rendering: optimizeLegibility` on `body` `for nicer kerning` → delete it; `font-kerning: auto` and `font-variant-ligatures: normal` are the defaults already.
- Text looks blurry on Windows → not a smoothing property's job; check the font's hinting and the size in px, since nothing here reaches Windows.

**Accessibility**
- [required] Smoothing does not change the colours, so WCAG 2.2 1.4.3 Contrast (Minimum) is measured as it always is; an override is never a contrast fix.
- [weak] Thinning strokes lowers legibility that the contrast ratio cannot show, most for light weights at small sizes; look at overridden text on a Mac at body size before shipping it.

**Check**
- *Script:* `tools/css-lint/lint.mjs` could flag `-webkit-font-smoothing` or `-moz-osx-font-smoothing` on `html`, `body` or `:root`, one prefix without the other, and any `text-rendering: optimizeLegibility`.
- *Judgement:* Is this text light on dark, and does it look wrong on macOS without the override?

**Sources:** [MDN `font-smooth`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-smooth), [MDN `text-rendering`](https://developer.mozilla.org/en-US/docs/Web/CSS/text-rendering), [MDN `font-kerning`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-kerning), [MDN `font-variant-ligatures`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-ligatures), [WebKit r239306](https://trac.webkit.org/r239306), [Zach Leatherman, font-smooth](https://www.zachleat.com/web/font-smooth/), [Dmitry Fadeyev, stop fixing font smoothing](http://usabilitypost.com/2012/11/05/stop-fixing-font-smoothing/), [modern-normalize #19](https://github.com/sindresorhus/modern-normalize/issues/19), [Bocoup, text-rendering](https://bocoup.com/blog/text-rendering), [marco.org, optimizeLegibility](https://marco.org/2012/11/15/text-rendering-optimize-legibility), [Carbon type reset](https://github.com/carbon-design-system/carbon/blob/main/packages/type/scss/_reset.scss), [GOV.UK Frontend typography helper](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/helpers/_typography.scss), [Primer React Tooltip](https://github.com/primer/react/blob/main/packages/react/src/TooltipV2/Tooltip.module.css), [Material Web icon](https://github.com/material-components/material-web/blob/main/icon/internal/_icon.scss), [Tailwind utilities](https://github.com/tailwindlabs/tailwindcss/blob/main/packages/tailwindcss/src/utilities.ts). Sources disagree on a global `antialiased`: Carbon (which also sets `optimizeLegibility` on `body`) and GOV.UK ship it on all text, Primer and the authors above keep the platform default. This page follows Leatherman and Fadeyev: the default, and an override scoped to light-on-dark surfaces.

## Sass modules

**What good looks like**
- [weak] Sass is used for its module system, build-time maths, mixins that expand to more than they cost, and loops that generate a known set.
- [strong] `@use` and `@forward` only; no `@import`.
- [moderate] A folder of mixins and functions emits no CSS.

**How**
- [required] **`@import` is deprecated.** "As of Dart Sass 1.80.0, the `@import` rule is deprecated and will be removed from the language in Dart Sass 3.0.0" ([Sass `@import`](https://sass-lang.com/documentation/at-rules/import/)); the team said it would wait at least two years from October 2024 ([Sass blog](https://sass-lang.com/blog/import-is-deprecated/)), a window that has now passed. Treat it as removed.
- [strong] **Modules load once.** "`@use` only ever loads each file once" ([Sass `@use`](https://sass-lang.com/documentation/at-rules/use/)), so every partial `@use`s what it needs; the old `import abstracts once in main` pattern leaves members out of scope.
- [strong] **Namespaced by default** (`bp.$md`); `as *` only for a module with distinctive names. Members starting with `-` or `_` "won't be part of a module's public API" (Sass `@use`). A folder's `_index.scss` with `@forward` is its single entry point.
- [moderate] **Migrate** with `sass-migrator module --migrate-deps <entry>` ([Sass migrator](https://sass-lang.com/documentation/cli/migrator/)), then read its diff: it cannot know which globals were meant to be public.

| Was Sass | Is now CSS | Note |
|---|---|---|
| `$variables` for design values | custom properties | which is which: [tokens](tokens.md#custom-properties-or-sass-variables) |
| `darken()` / `lighten()` | `oklch()`, `color-mix()` | perceptual, and works on custom properties |
| `@extend` | a layer, a knob, or repetition | `@extend` reorders output |
| nesting | CSS nesting | same limits either way |
| media-query mixin | still Sass | one place per breakpoint name ([tokens](tokens.md#custom-properties-or-sass-variables)) |
| `math.div`, unit maths | still Sass | build time, no runtime cost |

**Cases**
- A partial uses `$md` without `@use` and compiles only because main imported it first → `@use "../tokens/breakpoints" as bp;` in the partial; under modules nothing leaks in.
- `@use "abstracts"` starts emitting a rule → find the stray rule; every file that uses the module now duplicates it.
- The focus ring offset is typed five ways in one codebase → the scaffold's `focus.ring($clear)` mixin; one geometry, one place ([figma-handoff: focus rings](figma-handoff.md#focus-rings-reading-their-geometry) reads `$clear` off the frame).
- A single-edge outside stroke is wanted → the scaffold's `hairline.below($width)` draws an outer shadow offset by its width, taking no room, where a border would add a pixel and an inset shadow would cover the last one.

**Accessibility**
- [required] The focus mixin exists so every control draws one ring: WCAG 2.2 2.4.7 Focus Visible, 1.4.11 Non-text Contrast; [accessibility.md](accessibility.md) owns the ring.

**Check**
- *Script:* could flag `@import` in a `.scss`/`.sass` file and any CSS output from an abstracts module. `tools/toolkit-check/twins.mjs` fails a project copy of a scaffold mixin (registered as `scaffoldOwn` in `tools/toolkit-check/owned.json`) whose signature leaves the scaffold's.
- *Judgement:* Does this Sass feature do something CSS cannot?

**Sources:** Sass documentation as linked. The sources agree.

## Organising files

**What good looks like**
- [weak] One entry file that declares layers and loads partials, in cascade order, and does nothing else.
- [weak] One file per component, named after it; a folder of mixins that emits nothing.
- [required] Generated token files sit apart from hand-written partials, so code-standard rule 23's regenerate-and-diff covers exactly them; how a generated file is marked and kept fresh is [generated-code.md](generated-code.md).

**How**
- [weak] A working shape, in the frontend-build scaffold's names:

```
index.sass        layers declared, partials loaded, nothing else
tokens/           GENERATED (tokens.md)
base/             reset, layout, utilities, and mixins that emit nothing
components/<x>/   one folder per component, its sheet named after it
```

- [required] A project keeps the shape it has; what matters is the entry file's order, one owner per component and a mixin folder that emits no CSS. Sass cannot glob, so the scaffold's components list is generated from the component folders (frontend-build's `scripts/sass-entry.mjs`, run by the scaffold's `bin/css`; `--check` diffs it), never written (toolkit-standard §D 23).
- [weak] Shared mixins live in the scaffold and are changed there first; a project's copy is a registered twin, not a fork ([frontend-build scaffold](../../skills/frontend-build/assets/design-system-scaffold/design-system/README.md)).

**Cases**
- A documentation table's styles live inside `checkbox.scss`, loaded on every page → move them to the page or docs layer; a component file styles only its component (code-standard rule 5).
- Two components need the same shadow geometry → a mixin in `base/`, or better a token; never a third component file both import.
- A new component is added and its styles never load → its folder holds no partial named after it (`_<name>.sass`), or the list was not regenerated; `bin/css --check` says which.

**Accessibility**
- [weak] No criterion bears directly.

**Check**
- *Script:* `tools/tokens/check.mjs` proves generated files are untouched (code-standard rule 23), and the scaffold's `bin/css --check` that the entry's components list is its folders'; `tools/css-lint/lint.mjs` *own parts* catches a component file styling another.
- *Judgement:* Could a newcomer find where a component is styled from its name alone?

**Sources:** the frontend-build scaffold; Sass `@use` as linked. File layout is convention (commentary), not specification.

## Dead CSS

Dead and moved CSS is code-standard rule 50's.

**How**
- [weak] Dead CSS comes from three places: markup that moved (the selector names an old parent), a component deleted without its sheet, and states nobody can reach.
- [moderate] Chrome's Coverage panel lists unused bytes per stylesheet, but it records only what loaded and what you clicked during the session ([Chrome DevTools, Coverage](https://developer.chrome.com/docs/devtools/coverage)). A rule for an error state you never triggered reads as unused. Treat it as a list to investigate, never a list to delete.
- [weak] Grep the compiled sheet for a selector, then grep the templates for what it names; a selector with no match in any template is the stronger signal.

**Cases**
- A refactor moves the search form from the header to the sidebar → grep the compiled CSS for `header` rules naming it, in the same change (code-standard rule 50); the old rule matches nothing and nothing reports it.
- Coverage reports 70% of a sheet unused on the home page → most of it is other pages and other states; check selectors against templates before cutting.
- A component is removed from the library → remove its sheet, its line in the entry file and its stories together.

**Accessibility**
- [required] Deleting a rule for a state you could not reach can delete a focus or error style: WCAG 2.2 2.4.7, 3.3.1 Error Identification. Drive the state before deleting.

**Check**
- *Script:* could compare compiled selectors with the attributes and elements the templates render; none exists yet.
- *Judgement:* Which state or page would this rule serve, and can you reach it?

**Sources:** [Chrome DevTools, Coverage](https://developer.chrome.com/docs/devtools/coverage).

## Utilities

The utilities layer, visual styles and repeated layout needs are code-standard rules 6 and 11's.

**How**
- [required] The two classes code-standard rule 6 allows sit in the last layer, so they win; the visually hidden ruleset is [accessibility: hidden content](accessibility.md#hidden-content).
- [required] CUBE CSS defines a utility as "a CSS class that does one job and does that one job well", generated from tokens to move repetition into the HTML ([CUBE CSS, utility](https://cube.fyi/utility.html)). That is a coherent method, and it conflicts with code-standard rule 6, which styles by element and attribute, so a spacing or colour class has no place.

**Cases**
- A page wants `.mt-4` above one heading → use the layout component's gap or a knob; a margin class is a look written into the markup.
- Screen-reader-only text → `visually-hidden`, in the utilities layer, so no component can unhide it by accident.
- A project already ships token utilities as its stated method → record it as a ruling in `decisions.md` (or the context document's §6 where there is none); the gates read the project's facts, and the rest of this page still holds.

**Accessibility**
- [required] `visually-hidden` must stay readable by assistive technology (no `display: none`): WCAG 2.2 1.3.1 Info and Relationships. code-standard rule 18 for icon-only names.

**Check**
- *Script:* `tools/css-lint/lint.mjs` *a state is a pseudo-class* refuses a state spelled as a class; could flag any class in the utilities layer beyond the two.
- *Judgement:* Would removing this class change what the page does, or only how it looks?

**Sources:** [CUBE CSS](https://cube.fyi/utility.html). Sources disagree: utility-first methods put visual classes in markup; code-standard rule 6 keeps utilities to behaviour.
