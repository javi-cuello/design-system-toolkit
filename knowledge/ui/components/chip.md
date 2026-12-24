# Chip

A chip is a compact, rounded control for one value: a value to filter by, a value the person entered and can remove, or one choice of a few. This page owns the chip as a component, in design, in Figma and in code: filter, choice and input chips, removal, overflow and wrapping. Telling a chip from a badge or a tag, and tags used as metadata or links, stay in [`../patterns/chips.md`](../patterns/chips.md) ([badges, pills, chips and tags](../patterns/chips.md#badges-pills-chips-and-tags-telling-them-apart), [tags as metadata and links](../patterns/chips.md#tags-as-metadata-and-links)); applied filters shown back as chips are [filtering](../patterns/filtering.md#applied-filters-and-clear-all)'s. Related: [badge](badge.md), [segmented control](segmented-control.md), [combobox](combobox.md), [checkbox](checkbox.md).

```kb-facts
{
  "kind": "chip",
  "parts": [
    { "part": "filter set", "element": "fieldset", "role": "group", "name": ["legend", "aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "filter chip", "element": "input[type=checkbox]", "role": "checkbox", "name": ["label", "aria-labelledby", "aria-label"], "aria": [], "pseudo": [":checked", ":disabled", ":hover", ":active", ":focus-visible"], "keys": ["Space", "Tab", "Shift+Tab"], "focus": ["self"] },
    { "part": "choice set", "element": "fieldset", "role": "group", "name": ["legend", "aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "choice chip", "element": "input[type=radio]", "role": "radio", "name": ["label", "aria-labelledby", "aria-label"], "aria": [], "pseudo": [":checked", ":hover", ":active", ":focus-visible"], "keys": ["Tab", "Shift+Tab", "Space", "ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"], "focus": ["roving"] },
    { "part": "tag input", "element": "input", "role": "combobox", "name": ["label", "aria-labelledby", "aria-label"], "aria": ["aria-expanded", "aria-controls", "aria-activedescendant", "aria-invalid", "aria-describedby"], "pseudo": [":focus-visible"], "keys": ["ArrowDown", "Escape", "Enter", "Printable", "Tab"], "focus": ["active-descendant"] },
    { "part": "chip list", "element": "ul", "role": "list", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "remove button", "element": "button", "role": "button", "name": ["content", "aria-label"], "aria": [], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "overflow button", "element": "button", "role": "button", "name": ["content"], "aria": ["aria-expanded", "aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "status", "element": null, "role": "status", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/", "https://www.w3.org/WAI/ARIA/apg/patterns/radio/", "https://www.w3.org/WAI/ARIA/apg/patterns/button/", "https://www.w3.org/WAI/ARIA/apg/patterns/combobox/", "https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/", "https://www.w3.org/TR/wai-aria-1.2/", "https://www.w3.org/TR/html-aam-1.0/", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:checked", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible"]
}
```

## Overview

**Use when / don't use**
- [weak] A filter chip for a small facet of values that may hold together, an input chip for values the person entered; a single choice that applies at once is a segmented control, and one saved with a form is radios drawn as chips. The cases are [*Filter chips*](#filter-chips), [*Choice chips*](#choice-chips) and [*Input chips and tag entry*](#input-chips-and-tag-entry).
- [contested] One component or several. MUI ships one `Chip` that turns removable when `onDelete` is set ([Chip types](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/Chip/Chip.d.ts)); Material Web ships four elements, `md-assist-chip`, `md-filter-chip`, `md-input-chip` and `md-suggestion-chip` ([Material chips](https://github.com/material-components/material-web/blob/main/docs/components/chip.md)); Carbon four tags, `Tag`, `DismissibleTag`, `SelectableTag` and `OperationalTag` ([Carbon tag source](https://github.com/carbon-design-system/carbon/tree/main/packages/react/src/components/Tag)). The element changes between a toggle and a value with a remove button: Carbon's `SelectableTag` is a button with `aria-pressed`, its `DismissibleTag` a value with a close `button` of its own ([SelectableTag source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Tag/SelectableTag.tsx), [DismissibleTag source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Tag/DismissibleTag.tsx)), matching MUI's rename when `ListItem`'s `button` prop became `ListItemButton` ([MUI upgrade to v6](https://mui.com/material-ui/migration/upgrade-to-v6/)).

- [weak] **Assist and suggestion chips act; they choose nothing.** Material: "Does the chip represent an action (assist chip) or filter results (filter chip)?", and "Suggestion chips help narrow a user's intent by presenting dynamically generated suggestions" ([MDC chips](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/Chip.md)). Carbon's tags label, filter, remove or, as an operational tag, "disclose additional or overflow tags" ([Carbon tag](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/tag/usage.mdx)), and Atlassian's link or remove ([Atlassian tag](https://atlassian.design/components/tag/usage)); a chip that runs an action is Material's alone.

**Anatomy**
- [moderate] A container with a label and, optionally, a leading icon or avatar, a check when selected, or a trailing remove button: MUI (`label`, `icon`, `avatar`, `deleteIcon`), Material Web (icons, and an `avatar` on input chips) and Carbon (`renderIcon`, a close button on `DismissibleTag`).
- [weak] Chips come in a set with a name: [Material](https://github.com/material-components/material-web/blob/main/docs/components/chip.md) says chips "should always appear in a set".
- [required] The chip, and its remove button where it has one, each show a focus ring and meet the target size (figma-standard rules 26 and 39; WCAG 2.5.8).

## Filter chips

**Use when / don't use**
- [moderate] Use for a small, flat facet where several values may hold at once and seeing them all helps: tags, platforms, a handful of categories ([Material chips](https://github.com/material-components/material-web/blob/main/docs/components/chip.md): filter chips are "tags or descriptive words" that narrow content); Carbon's selectable tags "are frequently used as selections that filter data in the context of a page" ([Carbon tag](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/tag/usage.mdx)). Material sends a multi-select of more than five to chips rather than segmented buttons: "For more complex choices, or more than five items, use chips" ([Android segmented button](https://developer.android.com/develop/ui/compose/components/segmented-button)).
- [required] A facet's chips follow design-standard rule 4's limit; a row of chips that wraps is the failure that rule was written from.
- [weak] Don't use filter chips where the screen already has a filter bar for the same list ([filtering: filter bar, sidebar or filter dialog](../patterns/filtering.md#filter-bar-sidebar-or-filter-dialog)); one list, one filter control.
- [weak] Applied filters shown back as removable chips are a different job, [filtering's](../patterns/filtering.md#applied-filters-and-clear-all).

**How**
- [moderate] A labelled set: the facet's name sits before the chips or labels the group (Material: label the chip set).
- [required] Selected shows by more than colour: a check mark appears and the fill changes; the chip's width allows for the check so selection does not reflow the row (design-standard rule 2).
- [required] Counts follow design-standard rule 11, and a value with nothing behind it keeps its chip, disabled, showing its zero (design-standard rule 5).
- [weak] Values combine by OR within the set, AND with other facets ([filtering](../patterns/filtering.md)).
- [moderate] Selecting a chip updates the list at once and keeps focus on the chip.

**Cases**
- Six platform chips wrap to two rows at 1024px → a menu with checkboxes (design-standard rule 4).
- Selecting "Web" widens the chip by the check mark and shifts every chip after it → reserve the check's space in every chip.
- The selected chip differs only by a blue fill → add the check mark (1.4.1).
- A chip for "iOS" disappears when another filter leaves no iOS rows → keep it, disabled, with "(0)" (design-standard rule 5).

**Accessibility**
- [required] 4.1.2 (each chip exposes pressed or checked), 1.4.1, 1.4.11 (the selected state's indicator, against adjacent colours), 2.1.1, 2.5.8 Target Size, 4.1.3 (the new total announced).

**Build**
- [required] *Elements:* a `fieldset` with a `legend` holding `input type="checkbox"` and `label` pairs styled as chips, inside the list's GET form; or `button`s with `aria-pressed` in a labelled `role="group"` when script runs the filter (code-standard rule 20).
- [strong] *ARIA and keyboard:* checkbox semantics (Space toggles) or [APG button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) toggle semantics (Space and Enter; the label does not change when the state does). Each chip is a Tab stop; a [toolbar](toolbar.md) with roving focus is allowed for three or more chips but makes the set one Tab stop, which readers must discover.
- [required] *States:* `checked` or `aria-pressed="true"`; native `disabled` for a zero value; the selection as query parameters (code-standard rule 9).
- [required] *Rules:* code-standard rule 20 (works as a form without script), code-standard rule 9 and code-standard rule 62 (disabled is the control's own), code-standard rule 15 (counts are descriptions), code-standard rule 14 (focus kept after the list updates).
- [weak] *Detail:* [code: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set), [code: search and filter forms](../../code/html-semantics.md#search-and-filter-forms), [code: composite widgets and roving tabindex](../../code/accessibility.md#composite-widgets-and-roving-tabindex).

**Check**
- *Script:* tools/ui-check/check.mjs: design-standard rule 4 (more than four buttons in a group); could assert each chip exposes a pressed or checked state, the row's height and the chips' positions do not change on selection, and a zero-count chip is disabled, not absent.
- *Judgement:* Is the set small and stable enough to stay in sight, or will it grow past four?

**Sources:** Material as linked; design-standard rule 4 sets the limit, which Material does not.

## Choice chips

**Use when / don't use**
- [weak] A set where exactly one holds ("Daily", "Weekly", "Monthly"). Applying at once, it is a [segmented control](segmented-control.md#segmented-control); saved with a form, it is radios drawn as chips ([interaction: *Choosing a control for a choice*](../design/interaction.md#choosing-a-control-for-a-choice)). Calling it chips does not change what it is.
- [weak] Carbon lets selectable tags stand in for form controls in a form made only of tags ([Carbon tag](https://carbondesignsystem.com/components/tag/usage/)).
- [required] Don't use choice chips for more than four options (design-standard rule 4) or where "none" is a valid answer without a "None" option.

**How**
- [moderate] One selected at all times once a choice is made, with a sensible default selected ([ux: defaults](../design/ux.md#defaults)).
- [weak] Joined or evenly spaced in one row; the selected one by fill plus weight or a check.
- [weak] Changing the choice applies at once for a view setting, or waits for Submit inside a form, as the surrounding form does.

**Cases**
- `Popular / New / Sale` drawn as separate chips where one must hold → a segmented control.
- A `Choose a size` row of seven chips → a radio group or a select; seven is past the limit.
- Two choice chips can be on at once because they were built as toggles → radios; the build must match the rule.

**Accessibility**
- [required] 1.3.1 (the set's label names the question), 4.1.2 (radio semantics: one checked), 1.4.1, 2.1.1.

**Build**
- [strong] *Elements:* a `fieldset` and `legend` with `input type="radio"` and `label`s styled as chips (WCAG 1.3.1).
- [required] *ARIA and keyboard:* native radio keyboard (arrows move the selection within the group; one Tab stop), the same as the [APG radio group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) describes for custom builds.
- [strong] *States:* `checked`; a choice chip in a form is never a pressed button, which sends nothing with the form ([interaction: *Choosing a control for a choice*](../design/interaction.md#choosing-a-control-for-a-choice)). A single choice that applies at once is the segmented control's build, where pressed buttons are one of two contested options.
- [required] *Rules:* code-standard rule 9, code-standard rule 20, code-standard rule 16 (native controls follow the theme).
- [weak] *Detail:* [code: forms markup](../../code/html-semantics.md#forms-markup), [code: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set).

**Check**
- *Script:* could flag a group of chips with `aria-pressed` where only one can ever be pressed (should be radios), and a choice set of more than four.
- *Judgement:* Must exactly one hold? Then it is a radio group, whatever it looks like.

**Sources:** Carbon as linked.

## Input chips and tag entry

**Use when / don't use**
- [weak] Use for values the reader entered or picked in a multi-value field: people, labels, email addresses ([Material](https://github.com/material-components/material-web/blob/main/docs/components/chip.md): input chips are discrete pieces of information the user entered).
- [weak] Use with a combobox when values come from a known list, or free text when new tags are allowed ([selection: combobox and autocomplete](combobox.md#combobox-and-autocomplete), [selection: multi-select](../patterns/selection.md#multi-select)).
- [weak] Don't use input chips for a value set that is short and fixed; checkboxes show every option without typing.

**How**
- [weak] Chips sit inside or directly above the field, in the order entered; the text cursor follows the last chip.
- [weak] A value commits on Enter or on choosing a suggestion; comma or Tab committing is a choice to state in the design and keep everywhere.
- [moderate] Each chip has its own remove button with a name (`Remove Ada Lovelace`); a Backspace shortcut sits beside the button, never instead of it. Primer's token also removes on Backspace or Delete when focused ([Primer Token](https://primer.style/product/components/token/)).
- [contested] **Backspace in the empty text field: delete the last chip, or focus it first.** MUI's Autocomplete removes the last value when the input is empty ([useAutocomplete.js](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/useAutocomplete/useAutocomplete.js)); react-select pops the last value (`backspaceRemovesValue`, true by default, [Select.tsx](https://raw.githubusercontent.com/JedWatson/react-select/master/packages/react-select/src/Select.tsx)), which Atlassian's select is based on ([Atlassian select](https://atlassian.design/components/select/code)); Downshift's multiple selection "Removes the last selected item" ([useMultipleSelection](https://raw.githubusercontent.com/downshift-js/downshift/master/src/hooks/useMultipleSelection/README.md)). Angular Material instead moves focus to the last chip and deletes nothing, ignoring a held key "so that we don't accidentally remove too many chips" ([chip-input.ts](https://raw.githubusercontent.com/angular/components/main/src/material/chips/chip-input.ts)); Primer removes the last token and puts its text back in the field, selected, to edit ([TextInputWithTokens.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/TextInputWithTokens/TextInputWithTokens.tsx)). Left Arrow from the field moves focus to the last chip (Downshift).
- [moderate] A duplicate or invalid value is refused with a message on the field, not silently dropped ([forms: error messages and the error summary](../patterns/forms.md#error-messages-and-the-error-summary)).
- [weak] Values that differ in kind (a person, a team) may carry an avatar or icon, and keep the text.

**Cases**
- Typing an address that is already a chip adds a second copy → refuse it and say it is already added.
- The field accepts comma to commit, but a company name contains a comma → commit on Enter and suggestion only.
- A reviewer field shows 14 chips and the input is pushed to a fourth line → collapse to `+10 more` (next section).
- The values are an ordered set, where the order means something (a select's options, a variant axis's values, a priority list) → each chip can move as well as go: Shift with Left or Right moves the focused chip, a single-pointer control or the chip's drag does the same (WCAG 2.5.7), and the move is announced with the new position. A comma-separated text field is not this: it hides each value's edge, cannot refuse one duplicate, and cannot move one value. Infragistics' chip area reorders the focused chip with Shift+Left and Shift+Right ([Ignite UI chip](https://www.infragistics.co.kr/products/ignite-ui-angular/angular/components/chip)); Airtable's option editor shows a drag handle beside each option for its order ([Airtable single select](https://support.airtable.com/docs/single-select-field)). Where one of the values is the default, choosing the chip itself makes it so (a pressed state on the chip), rather than a second control listing the same values again.

**Accessibility**
- [required] 1.3.1 and 4.1.2 (the field has a label; chips are announced as values), 2.1.1 (every chip removable by keyboard), 3.3.1 Error Identification, 4.1.3 (a removal or addition announced), 2.5.8 (the remove target).

**Build**
- [required] *Elements:* a `label`led text `input` (with a `datalist` or a combobox popup for suggestions); chips as a `ul` of `li`, each holding the value text and a `button` named `Remove {value}`; the committed values also as hidden inputs, so the form submits them (code-standard rule 20).
- [strong] *ARIA and keyboard:* the [APG combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) for the input (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`; Down Arrow opens, Escape closes, Enter accepts); remove buttons are ordinary Tab stops.
- [strong] *States:* `aria-expanded` on the combobox; `aria-invalid` and `aria-describedby` on a refused value; a polite live region for `Ada Lovelace added`.
- [required] *Rules:* code-standard rule 18 (remove buttons are named), code-standard rule 14 (focus moves to the next chip or the input after a removal), code-standard rule 20 (values submit as form fields), code-standard rule 15.
- [weak] *Detail:* [code: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set), [code: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages), [code: focus management](../../code/accessibility.md#focus-management).

**Check**
- *Script:* could add and remove values by keyboard alone and assert every remove button has a name, focus lands on a neighbour after removal, a duplicate is refused with a described error, and the form submits every chip's value.
- *Judgement:* Is the value set open (tag entry) or closed (a multi-select would do)?

**Sources:** Material, Primer, APG, MUI, react-select (Atlassian) and Downshift as linked; they agree on removable values with named remove controls, and split on Backspace in the empty field: MUI, react-select and Downshift delete the last chip, Angular Material focuses it, Primer returns its text to the field.

## Removing chips, overflow and wrapping

**Use when / don't use**
- [weak] Applies to any set of chips that can grow: applied filters, input chips, tags on a row.
- [required] A growing set follows design-standard rule 2.

**How**
- [strong] **Remove:** a trailing "×" button inside the chip, its target meeting WCAG 2.5.8, named for what it removes; the whole chip is not the remove target unless the chip does nothing else.
- [strong] **After removal:** focus moves to the next chip, or the previous when the last was removed, or the field or bar when none is left.
- [weak] **Clear all** appears after two or more removable chips in a filter context ([filtering](../patterns/filtering.md#applied-filters-and-clear-all)).
- [moderate] **Wrapping:** in a field or a content area, chips may wrap inside their own container, which grows downward without moving anything above it. In a toolbar or table cell, they do not wrap: show as many as fit and a "+3 more" control.
- [weak] **Overflow control:** "+3 more" is a button that opens the full list in a popover, or expands the row in place (Carbon's operational tag discloses overflow tags in a popover or modal, [Carbon tag](https://carbondesignsystem.com/components/tag/usage/)).
- [moderate] **Long labels:** truncate with an ellipsis and keep the full text available on hover and focus (Carbon); a static label that truncates must be focusable or the full text must sit elsewhere, since Atlassian notes an unfocusable lozenge hides its truncated text ([Atlassian lozenge](https://atlassian.design/components/lozenge/usage)).
- [weak] Friedman asks for at least 8px between interactive tags and generous touch targets ([Friedman](https://smart-interface-design-patterns.com/articles/badges-chips-tags-pills/), commentary).

**Cases**
- Removing a chip leaves focus on the document body → move it to the next chip.
- Tags in a table cell wrap to three lines and double the row height → show two and "+4 more".
- A truncated user-defined tag `Accessibility review for…` is a static span with no way to read the rest → put the full text in the overflow popover or the row's detail.
- The "×" is a 12px glyph with chips 2px apart → a 24px target and 8px gaps.

**Accessibility**
- [required] 2.5.8 Target Size (remove targets, spacing), 2.4.3 Focus Order (focus after removal), 1.4.10 Reflow (wrapping, not horizontal scroll, inside a field), 1.4.13 Content on Hover or Focus (a full-text tooltip is dismissable and hoverable), 4.1.2.

**Build**
- [strong] *Elements:* a remove `button type="button"` inside each chip; "+3 more" a `button` with `aria-expanded` controlling a popover or the hidden chips.
- [strong] *ARIA and keyboard:* the overflow follows the [APG disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) (Enter or Space toggles, `aria-expanded`); a popover closes on Escape.
- [moderate] *States:* hidden chips carry `hidden`; truncation in CSS with the full text in the DOM, never cut in the template.
- [required] *Rules:* code-standard rule 18, code-standard rule 14, code-standard rule 17 (`hidden` beats the stylesheet), code-standard rule 19 (a `details`-based overflow adds Escape), code-standard rule 29 (truncation logic lives in the model, not the template).
- [weak] *Detail:* [code: truncation and line clamps](../../code/responsive.md#truncation-and-line-clamps), [code: touch targets](../../code/responsive.md#touch-targets), [code: disclosure, dialogs and popovers](../../code/html-semantics.md#disclosure-dialogs-and-popovers).

**Check**
- *Script:* could remove each chip by keyboard and assert where focus lands, measure remove targets at 24px or more and gaps between interactive chips, and assert a table row's height does not grow with its tag count.
- *Judgement:* Where can this set grow, and what moves when it does?

**Sources:** Carbon, Atlassian and Friedman as linked. Friedman's 48px touch target is a mobile figure; WCAG 2.5.8 sets 24px as the floor.

## In Figma

**Layers**
- [required] Auto layout throughout; the chip hugs its label, and a set wraps or not as [*Removing chips, overflow and wrapping*](#removing-chips-overflow-and-wrapping) says (figma-standard rule 33).
- [required] Layers named for their role, the same in every variant: `Label`, `Icon`, `Avatar`, `Check`; the remove button is an icon button instance and keeps its name (figma-standard rule 10). Positions are `Leading` and `Trailing`, never left and right (figma-standard rule 21).
- [weak] The unselected filter chip holds the check's space in its padding, so turning Selected on swaps space for the check and the chip keeps its width ([*Filter chips*](#filter-chips); design-standard rule 2).
- [required] A set of chips holds them in a slot, `Chips slot`, since each chip carries its own label and has variants (figma-standard rules 21 and 38); a chip filling a slot is public, with no `_` (figma-standard rule 8).
- [moderate] Kits draw the group as a set of its own: Material 3's `Chip groups` and PatternFly's `Label groups` (the Material 3 and PatternFly kits, read 2026-12-22). Material 3's scrolls one row or wraps; PatternFly's ends in an overflow label.

**Properties**
- [required] `Label` is a text property; `Show icon` sits directly above `Icon`, and on an input chip `Show avatar` above `Avatar` (figma-standard rules 5, 21 and 37).
- [required] `Show remove button` reveals the remove button (figma-standard rule 21).
- [strong] Removable is a property of the chip, named differently in each kit: Carbon's `Dismissible`, Atlassian's `isRemovable`, Fluent's `Dismiss`, Primer's `remove?`, Material 3's `Show closing icon` (the five kits, read 2026-12-22).

**Variants and states**
- [contested] **Filter chip and input chip as two sets or one.** Material 3's kit draws `Filter chip` and `Input chip` apart, and Carbon's splits selectable from read-only tags. Atlassian's `Tag`, Fluent's `Tag` and Primer's `Token` are one set, selected and removable as properties (all read 2026-12-22). Two sets keep a `Type` axis from pairing states one side cannot have (figma-standard rule 2).
- [required] The filter chip's axes run `Size → Selected → Disabled → State` (figma-standard rules 1 to 4).
- [contested] **Disabled as its own axis or a `State` value.** `Disabled` is a `State` value in the Material 3, Fluent and Cloudscape kits and Carbon's selectable tag (read 2026-12-22). figma-standard rule 1 departs: `Disabled` is a False/True axis just before `State`.
- [required] Selected differs from unselected by the check and the fill, never colour alone (WCAG 1.4.1); states follow figma-standard rule 31.
- [required] The input chip's states include the remove button's, an instance carrying its own, plus Focus on the chip where the chip takes focus (figma-standard rules 31 and 39), as Primer's token does for Backspace ([Primer Token](https://primer.style/product/components/token/)) and React Aria's and MUI's do in code ([*Alignment with code*](#alignment-with-code), States).
- [contested] **Whether the input chip draws `Selected`.** Material 3's `Input chip`, Primer's `Token` (`selected?` beside `remove?`) and Fluent's `Tag` (`Selected` beside `Dismiss`) draw it. Carbon's read-only tag, Atlassian's `Tag` and Cloudscape's `Token` do not (all read 2026-12-22). A set that draws it needs code that can select a removable chip ([*Alignment with code*](#alignment-with-code), States).
- [required] Sizes follow figma-standard rule 6.

**Tokens**
- [required] The chip's tokens follow figma-standard rules 24, 28, 29 and 32, in every state and mode.
- [required] The chip's boundary, where it identifies the control, and the check meet WCAG 1.4.11 in every state; state variants follow figma-standard rule 48.
- [required] Component tokens, where the project has them, follow figma-standard rule 49: `Component/Chip/Container/…`.

**Check**
- *Script*: figma-components-audit runs the rules cited above; the parity report compares the chip's boxes selected and unselected, which must match in width.
- *Judgement*: can a designer build every set on the page from the slot without detaching a chip?

**Sources.** The Carbon, Atlassian, Cloudscape, Material 3, Fluent, Primer and PatternFly kits, read 2026-12-22; MUI, Material Web and Carbon for the parts and the split; Primer for a focusable input chip.

## Alignment with code

**Structure**
- [contested] Code splits chips three ways: one component whose element changes by prop (MUI's `Chip` renders a button base when `clickable` or `onDelete` is set, a `div` otherwise; [Chip.js](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/Chip/Chip.js)), one component per job (Carbon's four tags, *Overview*), or a collection with items (React Aria's `TagGroup` holds a `TagList` of `Tag`s, a `grid` with selection and an optional remove button; [useTagGroup](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/tag/useTagGroup.ts), [useTag](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/tag/useTag.ts)).
- [weak] Kits do not always mirror their code's split: Carbon's Figma `Tag` carries a `Dismissible` boolean that Code Connect turns into a separate `DismissibleTag` ([Tag.figma.ts](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/code-connect/Tag/Tag.figma.ts)), while `SelectableTag` is a set of its own ([SelectableTag.figma.ts](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/code-connect/Tag/SelectableTag.figma.ts)). The kit draws `Tag - Read-only`, `Tag - Selectable` and `Tag - Operational` (the Carbon kit, read 2026-12-22).
- [weak] The set is a component where the code holds selection on it: React Aria gives each tag its `aria-selected` from the group's selection manager ([useGridListItem](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/gridlist/useGridListItem.ts)). The `Chips slot` mirrors that group ([*In Figma*](#in-figma), Layers).

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Size` | `size` |
  | `Selected=True` | `checked`, or `aria-pressed="true"` |
  | `State=Rest` | nothing |
  | `State=Hover`, `Press` | `:hover`, `:active`, set by the browser |
  | `State=Focus` | `:focus-visible` |
  | `Disabled=True` | `disabled` on the control |
  | `Label`, `Icon`, `Avatar` | the text, a leading icon (`aria-hidden`), an avatar |
  | `Show remove button` | a remove handler and a `button` named `Remove {label}` (code-standard rule 18) |
  | `Chips slot` | the chips, inside the set's `fieldset` or labelled group |

**States**
- [required] Rest, Hover, Press and Focus are set by the browser on the chip's control (the checkbox's label, the toggle `button`, or the remove `button`); no prop sets them, so each needs its frame (code-standard rule 9).
- [strong] Selected is set by code, in an attribute that differs by library: `aria-pressed` on Carbon's `SelectableTag` ([SelectableTag.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Tag/SelectableTag.tsx)), `aria-selected` on React Aria's grid rows ([useGridListItem](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/gridlist/useGridListItem.ts)), `checked` in this page's checkbox build. MUI's `Chip` has no selected prop at all ([Chip types](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/Chip/Chip.d.ts)), so a filter chip there switches `variant` by hand.
- [moderate] A removable chip takes focus itself: React Aria removes a focused tag on Delete or Backspace ([useTag](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/tag/useTag.ts)), and MUI's `Chip` does the same when `onDelete` is set ([Chip.js](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/Chip/Chip.js)). So the input chip draws Focus on the chip as well as the remove button's own states ([*In Figma*](#in-figma), Variants and states).
- [contested] Whether a removable chip can also be selected: MUI's `Chip` carries no selected state ([Chip types](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/Chip/Chip.d.ts)), while a React Aria `Tag` can be both, selectable through its group and removable through `onRemove` ([useTagGroup](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/tag/useTagGroup.ts)). The kits split the same way ([*In Figma*](#in-figma), Variants and states); the input set draws `Selected` only where its code can select.

**Differences**
- [weak] One filter-chip set serves the checkbox build and the `aria-pressed` build; the Mapping row names both, and the project's context document records which its code uses ([*Filter chips*](#filter-chips), Build).
- [weak] `Show remove button` is a boolean in Figma where code shows the button when a handler is passed (MUI `onDelete`; [*In code*](#in-code), Props), since Figma has no handler.
- [contested] **A tone axis on the chip.** Carbon's tags map a twelve-hue `Color` to `type` ([Tag.figma.ts](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/code-connect/Tag/Tag.figma.ts)), and Atlassian's `Tag` draws eleven `color` values. The Material 3, Primer and Cloudscape kits draw none (all read 2026-12-22). This page's chip has none: tone is the [badge](badge.md)'s.

**Check**
- *Script*: the component contract lists each set's axes beside the chip's props; `Selected` on an input chip whose code cannot select it, or a selected prop with no frame, is a finding unless *Differences* names it (design-code-parity).
- *Judgement*: does each Figma set match one element in code, a toggle or a value with a remove button, and could a developer build every frame from the selected attribute and the browser's states?

**Sources.** The Carbon, Atlassian, Material 3, Primer and Cloudscape kits, read 2026-12-22; MUI's Chip source and types, React Aria's useTagGroup, useTag and useGridListItem, and Carbon's Tag Code Connect files and SelectableTag source, all as linked. They split on one component, several or a collection, and on the selected attribute; they agree that a removable chip takes focus, and split on whether it can also be selected.

## In code

**Element**
- [required] A filter chip is a checkbox in a `fieldset` or a `button` with `aria-pressed`; an input chip is a list item holding the value and a named remove `button`. The markup is in [*Filter chips*](#filter-chips) and [*Input chips and tag entry*](#input-chips-and-tag-entry), Build (code-standard rules 9 and 20).
- [contested] What the set is. Material Web makes every chip set a toolbar, one Tab stop with arrows inside; Carbon's `SelectableTag` is a plain `button` with `aria-pressed`, each its own Tab stop ([SelectableTag.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Tag/SelectableTag.tsx)). [*Filter chips*](#filter-chips)' Build sets out both.

**Props**
- [moderate] A label, an icon, a selected state, `disabled`, `size`, and a remove handler for a removable chip: MUI (`label`, `icon`, `avatar`, `onDelete`, `disabled`, `size`) and Carbon (`text`, `renderIcon`, `selected`, `onChange`, `disabled`, `size`).
- [weak] Removable is a handler, not a flag: MUI shows the delete icon when `onDelete` is set.

**Check**
- *Script*: the parity loop compares each variant with its frame (design-code-parity); a test could select a chip and assert its box and its neighbours' did not move.
- *Judgement*: does each chip's element match its job: a toggle that filters, or a value that can be removed?

**Sources.** MUI, Material Web and Carbon sources as linked; they agree on the parts and split on one component or several, and on whether the set is one Tab stop.
