# Listbox

A listbox is a list of options shown in place, from which a person selects one or several: React Aria's ListBox, Fluent's Listbox, Polaris's Listbox, EUI's selectable list, Primer's ActionList with the `listbox` role. This page owns the listbox as a component, in design, in Figma and in code: its parts, single and multiple selection, focus and keys, groups, and long lists. A select, a combobox and a time picker hold a listbox in their popup, and take its behaviour from here. What spans components stays elsewhere: when an open list beats a select, its height and option names are [selection: *Visible listbox*](../patterns/selection.md#visible-listbox); several picks as checkboxes are [selection: *Multi-select*](../patterns/selection.md#multi-select); two lists that trade options are [selection: *Dual listbox*](../patterns/selection.md#dual-listbox-transfer-list); select all is [selection: *Select all and clear all*](../patterns/selection.md#select-all-and-clear-all); a list whose items act is [list](list.md). The one-tab-stop model is [code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex), which this page applies. Related: [select](select.md), [combobox](combobox.md), [time picker](time-picker.md), [checkbox](checkbox.md).

```kb-facts
{
  "kind": "listbox",
  "parts": [
    { "part": "listbox", "element": "select[size]", "role": "listbox", "name": ["label", "aria-labelledby", "aria-label"], "aria": ["aria-multiselectable", "aria-activedescendant", "aria-orientation", "aria-required", "aria-invalid", "aria-describedby"], "pseudo": [":focus-visible", ":focus-within", ":disabled"], "keys": ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Printable", "Space", "Shift+ArrowUp", "Shift+ArrowDown", "Shift+Space", "Control+ArrowUp", "Control+ArrowDown", "Control+Space", "Control+Shift+Home", "Control+Shift+End", "Control+A"], "focus": ["self", "roving", "active-descendant"] },
    { "part": "option", "element": "option", "role": "option", "name": ["content", "aria-label"], "aria": ["aria-selected", "aria-checked", "aria-disabled", "aria-setsize", "aria-posinset"], "pseudo": [":hover", ":checked", ":disabled", ":focus-visible"], "keys": [], "focus": ["roving"] },
    { "part": "group", "element": "optgroup", "role": "group", "name": ["label", "aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/listbox/", "https://www.w3.org/TR/wai-aria-1.2/#listbox", "https://www.w3.org/TR/wai-aria-1.2/#option", "https://www.w3.org/TR/html-aam-1.0/", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select"]
}
```

## Overview

**Use when / don't use**
- [strong] Use a listbox to pick one or several values from options a person can see. The APG: "A listbox widget presents a list of options and allows a user to select one or more of them" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). React Aria, Fluent and Polaris ship one as a component ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html), [Fluent Listbox types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Listbox/Listbox.types.ts), [Polaris Listbox source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Listbox/Listbox.tsx)).
- [strong] Don't use a listbox for items that hold buttons, links or checkboxes; [list: *Static and interactive lists*](list.md#static-and-interactive-lists) owns that line. React Aria agrees: "Interactive elements (e.g. buttons) within listbox items are not allowed" ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)).
- [weak] Don't use a listbox as navigation. EUI: "EuiSelectable is not intended for primary navigation" ([EUI selectable](https://eui.elastic.co/docs/components/forms/selection/selectable/)).
- [moderate] Few systems ship a listbox on its own. Carbon's `ListBox` is "a generic container component" behind its dropdowns, not a public part ([Carbon ListBox source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ListBox/ListBox.tsx)). Atlassian draws options only inside its select (the Atlassian kit, read 2026-12-22).

**Anatomy**
- [strong] A labelled container of options. An option holds a label and may hold a selection mark, a leading visual and a description. Groups of options carry a label. React Aria names `label` and `description` slots and `ListBoxSection` ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)). Primer and Fluent draw a check mark ([Primer Selection.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Selection.tsx), [Fluent useOption](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Option/useOption.tsx)).
- [required] A listbox outside another widget has a name: "If the element with role listbox is not part of another widget, such as a combobox, then it has either a visible label referenced by aria-labelledby or a value specified for aria-label" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/); WCAG 4.1.2).
- [required] Focus and selection look different. The APG: "The selected state must be visually distinct from the focus indicator" ([APG keyboard interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/); WCAG 2.4.7).

## Selecting one or many

**Use when / don't use**
- [strong] Single or multiple selection is set on the listbox, never per option. React Aria takes `selectionMode`, Fluent `multiselect`, Primer `selectionVariant` ([React Aria ListBox.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/ListBox.tsx), [Fluent Listbox types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Listbox/Listbox.types.ts), [Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)). How a selected option is drawn, a check or a tint, is [list: *Selection and the current item*](list.md#selection-and-the-current-item).
- [moderate] One kind of state per listbox. The APG: "It is strongly recommended to avoid designing a listbox widget that would have the need for more than one type of state" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). Primer says the same for mixed modes ([list: *Selection and the current item*](list.md#selection-and-the-current-item)).

**How**
- [contested] **Toggle or replace.** React Aria defaults to toggle: "Using the arrow keys moves focus but does not change selection." Its `replace` mode differs: "Using the arrow keys moves both focus and selection" ([React Aria selection](https://react-spectrum.adobe.com/react-aria/selection.html)). The native multiple `select` replaces, and adds with a held key: "Mouse users can hold the Ctrl ( Command on macOS) or Shift key" ([MDN `select`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select)). This page follows toggle: it is the APG's recommended model and React Aria's default (*Build*, below), and replace drops every earlier pick for anyone who does not know the held key.
- [moderate] **Selection follows focus** only in a single-select listbox, and only by choice. The APG: "Optionally, in a single-select listbox, selection may also move with focus." It warns this "can severely degrade accessibility in others" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). React Aria's `replace` mode does it (above).
- [contested] **Which attribute marks selection.** The APG allows either; "Conditions that would permit a listbox to include both aria-selected and aria-checked are extremely rare." It calls "aria-selected for single-select widgets and aria-checked for multi-select widgets" "a recommended convention" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). React Aria and Primer set `aria-selected` in both modes. Fluent's multiselect list becomes a `menu` of `menuitemcheckbox`es with `aria-checked` ([Fluent useListbox](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Listbox/useListbox.ts), [Fluent useOption](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Option/useOption.tsx)). This page departs from the APG's convention for multi-select and follows React Aria and Primer, `aria-selected` in both modes: the role stays `listbox` either way, and the stylesheet reads one attribute (*Build*, below).
- [weak] **Clearing.** React Aria's Escape clears the selection by default, and `disallowEmptySelection` keeps one picked ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)).
- [weak] **Select all** is better as its own buttons than as a key alone: such buttons "significantly improves accessibility" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). The control is [selection: *Select all and clear all*](../patterns/selection.md#select-all-and-clear-all).

**Cases**
- A multi-select list where Down Arrow silently drops every other pick → toggle behaviour: arrows move focus, Space toggles.
- A single-select list of report views reloads the page on each arrow press → apply on Enter or a button instead.
- An option shows a check and `aria-checked` while the list also sets `aria-selected` → keep one attribute.

**Accessibility**
- [required] A multi-select listbox sets `aria-multiselectable="true"` ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/); WCAG 4.1.2).
- [required] Selected differs from rest by more than colour (WCAG 1.4.1; figma-standard rule 61).

**Build**
- [required] Selected is styled from `[aria-selected="true"]` or `:checked`, so look and state are one fact (code-standard rules 6 and 9).
- [strong] Multiple selection follows the APG's recommended model, which "does not require the user to hold a modifier key": Space toggles; Shift with an arrow "Moves focus to and toggles the selected state of the next option" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). React Aria's toggle default matches it (above).

**Check**
- *Script:* could flag an `option` with both `aria-selected` and `aria-checked`, and two selected options under a listbox without `aria-multiselectable`.
- *Judgement:* with colour removed, can a person tell focused, selected and rest apart?

**Sources:** the APG and MDN; React Aria, Fluent and Primer source and docs as linked. Systems split on toggle and on the attribute, so two items are contested.

## Focus and keyboard

**Use when / don't use**
- [strong] A listbox is one tab stop, with arrows inside, as [code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex) sets out.
- [strong] DOM focus and selection are two things. The APG: "DOM focus (the active element) is functionally distinct from the selected state" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). React Aria exposes `data-focused` and `data-selected` apart ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)).

**How**
- [contested] **Where focus sits.** React Aria moves real focus between options by default, with `shouldUseVirtualFocus` as the opt-in ([React Aria useListBox](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/listbox/useListBox.ts)). Fluent, Polaris and EUI keep focus on the list and point at the option with `aria-activedescendant` ([Fluent useListbox](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Listbox/useListbox.ts), [Polaris Listbox source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Listbox/Listbox.tsx), [EUI selectable_list source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/selectable/selectable_list/selectable_list.tsx)). The APG allows both. This page follows React Aria in a listbox that stands alone, real focus moved by the roving tabindex it applies (above); `aria-activedescendant` is for a listbox whose focus must stay elsewhere, as in a combobox's input, which is where Fluent, Polaris and EUI use their lists.
- [moderate] **Entering the list.** The APG: "If an option is selected before the listbox receives focus, focus is set on the selected option." Otherwise focus lands on the first option ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). Fluent's single-select list starts at the selected option ([Fluent useListbox](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Listbox/useListbox.ts)).
- [moderate] **Keys.** Up and Down move. Home and End jump: "Supporting this key is strongly recommended for lists with more than five options" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). Fluent adds Page Up and Page Down ([Fluent useListbox](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Listbox/useListbox.ts)).
- [moderate] **Range and select-all keys.** In a multi-select list the APG lists four more keys, each optional. Shift+Space selects from the last pick to the focused option. Ctrl+Shift+Home selects up to the first option, and Ctrl+Shift+End down to the last. Ctrl+A selects all ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)).
- [strong] **Type-ahead** is [code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex)'s. React Aria matches on an option's `textValue`, "used for features like typeahead" ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)).
- [moderate] **The alternative key model.** In it, "moving focus without holding a Shift or Control modifier unselects all selected options except the focused option": a bare arrow selects only the option it lands on, Ctrl with an arrow moves without changing selection, and Ctrl with Space toggles ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). MDN notes the native list's keys "are not standardized and depend on the browser and operating system" ([MDN `select`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select)).
- [moderate] **Horizontal lists** set `aria-orientation="horizontal"` and use Left and Right ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). React Aria takes `orientation` and a `grid` layout ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)).
- [contested] **Disabled options.** The APG finds it "useful for an element to convey a disabled state while remaining focusable, especially inside of composite widgets" ([APG keyboard interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)). React Aria's disabled options "cannot be selected, focused, or otherwise interacted with" ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)). This page follows the APG: a disabled option stays focusable with `aria-disabled`, so the arrows reach it and a screen-reader user learns it exists, the same choice [toolbar: *Disabled controls in a toolbar*](toolbar.md#disabled-controls-in-a-toolbar) makes.

**Cases**
- A listbox of 40 countries with no type-ahead → typing "P" should reach Peru.
- A listbox where Tab steps through every option → one tab stop; arrows inside.
- A list opens with focus on the first option though the fifth is selected → focus starts on the selected one.

**Accessibility**
- [required] WCAG 2.1.1: every action works from the keyboard. WCAG 2.4.7: the focused option shows a focus indicator.
- [required] WCAG 4.1.2: the active option is exposed, by DOM focus or by `aria-activedescendant`. The APG: "The listbox role supports the aria-activedescendant property, which provides an alternative to moving DOM focus among option elements" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)).

**Build**
- [required] The focused option's look comes from `:focus-visible`, or from the option `aria-activedescendant` names, styled by attribute (code-standard rule 9).
- [strong] A native `select` with `size` above one gives a single-select list its keys for nothing; [selection: *Visible listbox*](../patterns/selection.md#visible-listbox) owns that build.
- [moderate] Not a `select multiple` for several picks: its mouse users must "hold the Ctrl ( Command on macOS) or Shift key" and its keys "are not standardized" ([MDN `select`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select)), and GOV.UK sends several picks to checkboxes ([GOV.UK select](https://design-system.service.gov.uk/components/select/)). Several picks are checkboxes ([selection: *Multi-select*](../patterns/selection.md#multi-select)), or a custom listbox with `aria-multiselectable` where the options must stay one tab stop.

**Check**
- *Script:* could load the list headless, press Down, and assert one option has `tabindex="0"` or is the active descendant.
- *Judgement:* does every key in the APG's table do what it says?

**Sources:** the APG, WAI-ARIA 1.2 and MDN; React Aria, Fluent, Polaris and EUI source and docs as linked. Systems split on focus and on disabled options, so two items are contested.

## Groups and long lists

**Use when / don't use**
- [strong] Group options under labels when the list has natural sets. Native `optgroup`, React Aria's `ListBoxSection` and Primer's `ActionList.GroupHeading` do it ([MDN `select`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select), [React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html), the Primer kit, read 2026-12-22).

**How**
- [required] A group is `role="group"` inside the listbox, named by `aria-label` or `aria-labelledby`. "All option groups contain at least one option" ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/); WCAG 1.3.1).
- [moderate] **Long lists** render part of their options. Each rendered option then carries `aria-setsize` and `aria-posinset` ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)). EUI's list is virtualised by default, and React Aria adds `ListBoxLoadMoreItem` ([EUI selectable_list source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/selectable/selectable_list/selectable_list.tsx), [React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)).
- [moderate] **Empty and loading.** React Aria takes `renderEmptyState` and sets `data-empty` ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)). Atlassian draws `Empty state` and `Loading state` parts (the Atlassian kit, read 2026-12-22). A no-matches message is a status message. That page section, [code accessibility: *Selection controls past the native set*](../../code/accessibility.md#selection-controls-past-the-native-set), also owns what an option may hold.

**Cases**
- A 2,000-option list rendered whole → render what shows and set `aria-setsize="2000"` on each rendered option.
- A group heading left with no options after filtering → hide the group with its last option.

**Accessibility**
- [required] WCAG 1.3.1: groups are exposed as groups with a name, not as styled rows.

**Build**
- [required] Native groups are `optgroup` with a `label`; custom groups are `role="group"` with a name ([WAI-ARIA 1.2 listbox](https://www.w3.org/TR/wai-aria-1.2/#listbox)).

**Check**
- *Script:* could flag a `role="group"` in a listbox with no name or no option.
- *Judgement:* scrolled to the middle of a long list, can a person tell which group they are in?

**Sources:** the APG, WAI-ARIA 1.2 and MDN; React Aria and EUI source and docs; the Primer and Atlassian kits.

## In Figma

**Layers**
- [required] Auto layout throughout (figma-standard rule 33), and each layer named for its role, the same in every variant (figma-standard rule 10).
- [strong] No kit read draws a standalone listbox; each draws an option row for its select or dropdown. Fluent's `.ListItem` holds `Checkmark-control`, `Image` and `Text`. Atlassian's `<Option>` holds `Label`. Carbon's is `_Dropdown list item - Default` (the Fluent 2, Atlassian and Carbon kits, read 2026-12-22).
- [required] The list holds its options in a slot, never as nested instances with text overrides (figma-standard rule 38). Atlassian fills its select from `slot {Options}` (the Atlassian kit, read 2026-12-22).

**Properties**
- [required] The option's label is a text property (figma-standard rules 21 and 37). Fluent's kit names it `Text`, Carbon's `List item text`.
- [required] An optional part's boolean sits above what fills it (figma-standard rules 5 and 21). Primer's kit pairs `leadingVisual?` with `leadingVisual`.
- [contested] **Single or multiple.** Fluent draws `Type` (`Single select`, `Multi select`, `Header`), Carbon `Type` (`Single select`, `Multi-select`). Atlassian draws `type` (`default`, `checkbox`, `radio`). Primer draws two sets, `ActionList.Item/SingleSelect` and `ActionList.Item/MultiSelect` (the four kits, read 2026-12-22). This page follows Fluent and Carbon, one `Type` axis: the code sets the mode once on the list (*Selecting one or many*), and figma-standard rule 56 takes the shape that mirrors the code.

**Variants and states**
- [required] `Selected` is a True/False variant (figma-standard rules 1 and 21). Atlassian draws `isSelected`, Primer `selected?`. Carbon folds it into `State` as `Selected` and `Selected + Hover`. Fluent's `.ListItem` has no selected variant at all (the kits, read 2026-12-22).
- [required] `State` runs `Rest → Focus → Hover → Press`, with `Disabled` its own axis (figma-standard rules 1, 3, 4 and 39). Fluent's kit carries `Rest`, `Hover`, `Pressed`, `Disabled` and `Focus` in one `State`.
- [moderate] `Size` where the code has sizes (figma-standard rule 6). Carbon's kit draws `Large` to `Extra small`, Primer's `small` to `large`.

**Tokens**
- [required] Every fill, stroke, padding, gap and radius is bound (figma-standard rules 24, 28 and 29). Fluent binds `Corner-radius/List/Default` and `Spacing/Horizontal/SNudge`. Atlassian binds `color/background/selected/default` and `color/border/selected` on a selected option (the Fluent 2 and Atlassian kits, read 2026-12-22).
- [required] Each state binds its own state's tokens (figma-standard rule 48), and Selected differs from Rest by more than colour (figma-standard rule 61). Atlassian's selected option adds a left border.

**Check**
- *Script*: figma-components-audit runs the rules cited above.
- *Judgement*: placed in a list with one focused and one selected option, can a person tell them apart?

**Sources.** The Fluent 2, Atlassian, Carbon, Primer and PatternFly kits, read 2026-12-22. PatternFly draws only its dual list's item, with `Selected` in `State` (the PatternFly kit, read 2026-12-22). The Material 3, Cloudscape, Elastic, Codex and USWDS kits were not opened for an option part.

## Alignment with code

**Structure**
- [strong] Code splits the list from the option. React Aria has `ListBox`, `ListBoxItem` and `ListBoxSection`; Fluent `Listbox`, `Option` and `OptionGroup`; Primer `ActionList` and `ActionList.Item` (sources above). The Figma option set mirrors the option.
- [moderate] Figma draws no list part, so the list's props live in the select or dropdown that holds it (the kits, read 2026-12-22).

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10):

  | Figma | Code |
  |---|---|
  | `Selected=True` | `aria-selected="true"`, or `:checked` on a native `option` |
  | `Type` single or multiple | `aria-multiselectable` on the list; React Aria `selectionMode`, Fluent `multiselect` |
  | Atlassian's `type=checkbox` | Fluent's `aria-checked` under `multiselect` |
  | `Disabled=True` | `aria-disabled="true"`, or `disabled` on a native `option` |
  | `State=Hover`, `Focus` | `:hover`, `:focus-visible`; React Aria `data-hovered`, `data-focus-visible` |
  | Group label | `optgroup` `label`, or a named `role="group"` |
  | `Size` | `size` on the field that holds the list |

**States**
- [required] The browser sets hover and focus. Script sets selected and disabled on a custom option, which has no native state (WCAG 4.1.2).

**Differences**
- [required] `Selected` is its own property where Carbon folds it into `State` and Fluent leaves it out (figma-standard rules 1 and 57).
- [moderate] Carbon's and Fluent's single and multiple rows differ by `Type`; code sets the mode once on the list (sources above).

**Check**
- *Script*: the component contract lists the option set beside the code's option and its props (design-code-parity).
- *Judgement*: does the stylesheet read selected and focused from the attributes the option sets?

**Sources.** React Aria, Fluent and Primer source as linked; the kits; figma-standard rules 1 and 57.

## In code

**Element**
- [required] The native list is a `select` with `size` above one, which is a `listbox` (with `multiple` it is one too, but not for several picks: *Focus and keyboard*, above) ([HTML-AAM](https://www.w3.org/TR/html-aam-1.0/); [selection: *Visible listbox*](../patterns/selection.md#visible-listbox)).
- [strong] A custom list is `role="listbox"` holding `role="option"`s. React Aria renders a `div`, Polaris and Primer a `ul` ([React Aria useListBox](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/listbox/useListBox.ts), [Polaris Listbox source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Listbox/Listbox.tsx), [Primer List.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/List.tsx)).
- [required] An `option` sits in a `listbox` or in a `group` inside one ([WAI-ARIA 1.2 option](https://www.w3.org/TR/wai-aria-1.2/#option)).
- [weak] Fluent's `Listbox` serves a combobox, a dropdown, or stands alone: "Whether the Listbox renders within a Combobox, Dropdown, or picker, or as a standalone widget" ([Fluent Listbox types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-combobox/library/src/components/Listbox/Listbox.types.ts)).

**Props**
- [strong] List: a name, the selection mode, the selected values with a change handler, disabled values, and an empty state. Option: an id, its label, a text value for type-ahead, and `disabled` (React Aria, Fluent and Primer, sources above).
- [weak] React Aria adds `shouldFocusWrap`, `escapeKeyBehavior`, `layout` and `orientation` ([React Aria ListBox](https://react-spectrum.adobe.com/react-aria/ListBox.html)).

**Check**
- *Script*: could load the list headless, press Down then Space, and assert one option changed `aria-selected`.
- *Judgement*: with scripts off, does the native `select` beneath still submit a value?

**Sources.** WAI-ARIA 1.2, HTML-AAM and the APG; React Aria, Fluent, Polaris, Primer, EUI and Carbon source and docs as linked.
