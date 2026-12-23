# List

A list is a vertical stack of like items, read or acted on one at a time: Primer's ActionList, Fluent's List, Material's list, Carbon's contained list, Cloudscape's List. This page owns the list as a component, in design, in Figma and in code: its static and interactive forms, the item's parts, selection and the current item, row sizes, dividers and groups. What spans components stays elsewhere. A table, a list or cards is [tables: table, list or cards](../patterns/tables.md#table-list-or-cards); picking a value from a list is [selection: visible listbox](../patterns/selection.md#visible-listbox); a popup of actions is [accessibility: menus, menu buttons and toolbars](../../code/accessibility.md#menus-menu-buttons-and-toolbars); a list of places in a sidebar is [sidebars: navigation sidebar](../patterns/sidebars.md#navigation-sidebar); list markup is [html-semantics: lists](../../code/html-semantics.md#lists-description-lists-and-figures). Related: [card](card.md), [combobox](combobox.md), [select](select.md), [button](button.md).

```kb-facts
{
  "kind": "list",
  "parts": [
    { "part": "list", "element": "ul", "role": "list", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-describedby"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "item", "element": "li", "role": "listitem", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "item-action", "element": "button", "role": "button", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-describedby", "aria-disabled", "aria-current"], "pseudo": [":hover", ":active", ":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "item-link", "element": "a[href]", "role": "link", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-describedby", "aria-current"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter"], "focus": ["self"] },
    { "part": "trailing-action", "element": "button", "role": "button", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-haspopup=menu", "aria-expanded"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] }
  ],
  "sources": ["https://html.spec.whatwg.org/multipage/grouping-content.html#the-ul-element", "https://www.w3.org/TR/wai-aria-1.2/#list", "https://www.w3.org/TR/wai-aria-1.2/#listitem", "https://www.w3.org/TR/html-aam-1.0/", "https://www.w3.org/WAI/ARIA/apg/patterns/listbox/", "https://www.w3.org/WAI/ARIA/apg/patterns/grid/", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible"]
}
```

## Overview

**Use when / don't use**
- [strong] A list for like items stacked one per row, each read or acted on alone. Primer: "a vertical list of interactive actions or options" ([Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/)). Fluent: "a collection of like items or information repeated in a vertical stack" ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage)). Cloudscape: "a group of consecutive items displayed one below the other" ([Cloudscape List](https://cloudscape.design/components/list/)).
- [strong] Not a table: when items share attributes read down a column, it is a table ([tables: table, list or cards](../patterns/tables.md#table-list-or-cards)). Fluent sends columns to DataGrid or Table; Carbon sends "multiple column headers" to its structured list ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage), [Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).
- [moderate] Not a tree: items with children of their own are a tree view. Fluent: "List items cannot contain subordinate levels of like-items. For nesting and hierarchy, use a Tree." ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage)). Carbon sends lists nested "more than one level deep" to the data table ([Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).
- [strong] Not a menu: a popup of commands opened from a button is a menu, with its own roles and keys ([accessibility: menus, menu buttons and toolbars](../../code/accessibility.md#menus-menu-buttons-and-toolbars)). Primer builds ActionMenu on ActionList but gives the list the menu role ([Primer List.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/List.tsx)).
- [moderate] Not a site's navigation: a list of places is a navigation list inside `nav`, marked with `aria-current`. Primer ships NavList apart, rendering a `nav` around an ActionList ([Primer NavList source](https://github.com/primer/react/blob/main/packages/react/src/NavList/NavList.tsx)); the pattern is [sidebars: navigation sidebar](../patterns/sidebars.md#navigation-sidebar).
- [moderate] Not cards: items that are mostly image or free text, browsed rather than scanned, are cards ([card](card.md); [tables: table, list or cards](../patterns/tables.md#table-list-or-cards)).

**Anatomy**
- [strong] A container holding items; each item has, in reading order, an optional leading visual, a label, an optional description, an optional trailing visual or text, and an optional trailing action. Primer names `LeadingVisual`, `Description`, `TrailingVisual` and `TrailingAction` ([Primer ActionList index](https://github.com/primer/react/blob/main/packages/react/src/ActionList/index.ts)); Cloudscape `icon`, `content`, `secondaryContent` and `actions` ([Cloudscape List interfaces](https://github.com/cloudscape-design/components/blob/main/src/list/interfaces.ts)); Material `start`, `headline`, `supporting-text`, `trailing-supporting-text` and `end` slots ([Material Web list docs](https://github.com/material-components/material-web/blob/main/docs/components/list.md)); Atlassian `iconBefore`, `description` and `iconAfter` ([Atlassian menu types](https://unpkg.com/@atlaskit/menu/dist/types/types.d.ts)).
- [strong] Optional around the items: a list heading, group headings, and dividers. Primer ships `Heading`, `Group`, `GroupHeading` and `Divider`; Carbon a `label` header with an optional `action`; MUI a `subheader` ([Primer ActionList index](https://github.com/primer/react/blob/main/packages/react/src/ActionList/index.ts), [Carbon ContainedList source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ContainedList/ContainedList.tsx), [MUI List source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/List/List.js)).
- [required] Every interactive item shows focus (WCAG 2.4.7; figma-standard rule 39) and meets the target size (WCAG 2.5.8; figma-standard rule 26).

## Static and interactive lists

**Use when / don't use**
- [strong] The list's role follows what a person does with its items. Fluent computes it: `list` with no selection, `listbox` with selection, `grid` in its composite navigation mode ([Fluent calculateListRole](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-list/library/src/utils/calculateListRole.ts)). Primer's items take `option` under a `listbox` and `menuitem` roles under a `menu` ([Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)). Material's item `type` is `text`, `button` or `link` ([Material Web list-item.ts](https://github.com/material-components/material-web/blob/main/list/internal/listitem/list-item.ts)).
- [strong] Four forms result. **Static**: items to read. **One action per item**: each item is a button or a link. **Selection**: items picked as values, a listbox ([selection: visible listbox](../patterns/selection.md#visible-listbox)). **Several actions per item**: a main action and secondary ones.

**How**
- [strong] **Static.** A `ul` of `li`, no focus stops. Carbon's `ContainedListItem` renders a plain `li` until it gets `onClick` ([Carbon ContainedListItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ContainedList/ContainedListItem/ContainedListItem.tsx)); Material's `type="text"` item takes `tabindex="-1"` (source above).
- [strong] **One action per item.** The `li` holds one `button` or `a` that fills the row. Primer renders `li` > `button` when the list has no role ([Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)); Carbon renders `li` > `button` with `onClick` (source above); Primer's `LinkItem` "renders a full-size anchor inside ListItem" ([Primer ActionList index](https://github.com/primer/react/blob/main/packages/react/src/ActionList/index.ts)); GOV.UK's task list puts one link in each `li` ([GOV.UK task list template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/task-list/template.njk)).
- [strong] **Secondary actions sit beside the main one, never inside it.** Carbon: item content "Must not contain any interactive elements. Use props.action to include those" ([Carbon ContainedListItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ContainedList/ContainedListItem/ContainedListItem.tsx)). Primer renders `TrailingAction` after the item's button, and refuses it in a `menu` or `listbox` ([Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)). Cloudscape takes `actions` apart from `content` (source above).
- [contested] **Several actions per item: a list of buttons, or a grid.** As a list, each action is its own Tab stop: Carbon, Primer and Cloudscape (above). As a grid, the list is one Tab stop with arrow keys between rows and into a row's controls: React Aria's `GridList` renders `role="grid"` rows ([React Aria GridList.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/GridList.tsx)), Fluent's composite mode a `grid`. Fluent's own usage page says the opposite: "grid is not an appropriate role option for Lists", since rows with differing actions would leave empty cells ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage)). The APG offers grids for "grouping other widgets", among them "a message recipients list" ([APG grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)).
- [strong] **A listbox holds no interactive elements.** The APG: a listbox "does not provide an accessible way to present a list of interactive elements, such as links, buttons, or checkboxes. To present a list of interactive elements, see the Grid Pattern." ([APG listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)) Primer refuses a trailing action in a listbox for the same reason (above).

**Cases**
- A sidebar list of saved filters, each opening its view → `li` > `a` per item, `aria-current` on the open one; a navigation list ([sidebars: navigation sidebar](../patterns/sidebars.md#navigation-sidebar)).
- A list of members, each with a "Remove" button and a name that opens the profile → `li` holding a link and a named button side by side. That is two Tab stops per row, or a grid.
- A list of options with checkboxes, each row also holding a "Delete" button → not a listbox; a list of checkbox rows with sibling buttons, or a grid.
- A row whose whole surface is a `button` with a second `button` nested inside it → invalid HTML (interactive content inside `button`); move the second out as a sibling.

**Accessibility**
- [required] 1.3.1 Info and Relationships: the items are a list in the markup (code-standard rule 1). 4.1.2 Name, Role, Value: each action has a role and a name. 2.1.1 Keyboard: every action is reachable.
- [required] A composite role (`listbox`, `grid`) ships with its full keyboard or not at all ([accessibility: composite widgets and roving tabindex](../../code/accessibility.md#composite-widgets-and-roving-tabindex)).
- [contested] **Arrow keys in a plain list.** Material's list moves focus with Up, Down, Home and End over `role="list"` items with a roving tabindex ([Material Web list-controller.ts](https://github.com/material-components/material-web/blob/main/list/internal/list-controller.ts)). WAI-ARIA gives `list` no keyboard model: it is a document structure role ([WAI-ARIA 1.2 list](https://www.w3.org/TR/wai-aria-1.2/#list)). Primer enables its focus zone only for `menu`, `menubar` and `listbox` ([Primer List.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/List.tsx)).

**Build**
- [required] A static or one-action list is `ul` (or `ol` where order matters) of `li`; each action is a native `button` or `a` inside its `li` (code-standard rules 1 and 8; [html-semantics: lists](../../code/html-semantics.md#lists-description-lists-and-figures)).
- [weak] Where styling removes list markers and the count matters, add `role="list"` ([html-semantics: *Lists*](../../code/html-semantics.md#lists-description-lists-and-figures)). Carbon sets it on purpose, citing the WebKit bug ([Carbon ContainedList source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ContainedList/ContainedList.tsx)); Cloudscape and Primer render a `ul` the same way ([Cloudscape List internal](https://github.com/cloudscape-design/components/blob/main/src/list/internal.tsx)).
- [required] A selection list is a listbox built as [selection: visible listbox](../patterns/selection.md#visible-listbox) sets out; a grid follows [accessibility: composite widgets and roving tabindex](../../code/accessibility.md#composite-widgets-and-roving-tabindex) (code-standard rule 20 for the no-script path).
- [required] Without script, every action is a link or a form button (code-standard rule 20).

**Check**
- *Script* could: flag an interactive element inside a `button` or an `a`; a `role="listbox"` or `role="option"` holding a focusable descendant; a `ul` whose `li` children hold more than one focusable element with no names.
- *Judgement*: does each row do one thing, or several, and does the markup say which?

**Sources.** Fluent, Primer, Material, Carbon, Cloudscape and React Aria source as linked; the APG listbox and grid patterns; WAI-ARIA 1.2. Systems agree on the list, button and listbox forms; they split on the grid for rows with several actions, and Fluent's docs and code disagree with each other.

## Item content

**What good looks like**
- [moderate] Items in one list share one content shape. Fluent: "Create parallel structures in list items"; Carbon: "the structure of the content should be similar per row" ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage), [Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).
- [moderate] Item text is concise. Carbon: "multiple lines of concise content, but should not contain multiple paragraphs" ([Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)); Fluent: "keep all items in a single list to similar line lengths" ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage)).

**How**
- [moderate] **Leading visual** where it helps scanning: an icon, avatar or image. Primer: "When listing system sections, features, or options, use leading visuals to improve the items' scannability", and leave them out where context already says the content type ([Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/)). Carbon's item icon is "decorative" ([Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).
- [moderate] **Description** in the secondary text colour under or beside the label; its type and colour are [visual: type for UI and long-form content](../design/visual.md#type-for-ui-and-long-form-content). Primer offers `inline` and `block` descriptions ([Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)); Material a `supporting-text` slot, one or two lines ([Material Web list docs](https://github.com/material-components/material-web/blob/main/docs/components/list.md)).
- [moderate] **Trailing visual or text** for status, a count or a shortcut, with no target of its own. Primer: "these side visuals don't have dedicated interaction targets"; a right arrow says more options follow ([Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/)). Material's `trailing-supporting-text` holds a number (source above).
- [moderate] **Trailing action** for one secondary interaction on the item, such as a menu. Primer: it "may appear when an item is hovered, and can be keyboard focused individually" ([Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/)); Carbon's `action` takes a button, link, tag or toggle ([Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).
- [weak] **Danger items** go last. Primer: "Place danger items at the end of the list", with a confirmation for destructive actions ([Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/)); [actions: destructive actions](../patterns/actions.md#destructive-actions) owns the confirmation.
- [contested] **Unavailable items.** Fluent: "Lists should not contain empty or disabled list items" ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage)). Primer keeps them: `disabled`, and `inactive` with an `inactiveText` that "must include text that explains why" ([Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/), [Primer shared.ts](https://github.com/primer/react/blob/main/packages/react/src/ActionList/shared.ts)). Carbon and Atlassian take `disabled` and `isDisabled` ([Carbon ContainedListItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ContainedList/ContainedListItem/ContainedListItem.tsx), [Atlassian menu types](https://unpkg.com/@atlaskit/menu/dist/types/types.d.ts)).
- [weak] **Loading items.** Primer's `loading` swaps the leading visual, or the trailing one where there is none, for a spinner and announces "Loading" ([Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)).

**Cases**
- A list of repositories where some rows carry a 40-word description and others none → one shape: a one-line description on every row, or a trailing visual for what differs.
- A row's trailing "⋯" shown only on hover → also shown on focus within the row, and reachable by Tab, as Primer's trailing action is.
- A disabled item with no reason → the reason, as Primer's `inactiveText`; or the item removed, as Fluent asks.

**Accessibility**
- [required] The description is tied to the item's action with `aria-describedby`, never part of its name (code-standard rule 15). Primer wires `inlineDescriptionId` and `blockDescriptionId` into `aria-describedby` ([Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)); GOV.UK's task-list link names its hint and status the same way ([GOV.UK task list template](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/task-list/template.njk)).
- [required] A trailing icon-only action has a name that says which item it acts on, `More actions for invoice 1042` (code-standard rule 18; WCAG 2.4.6).
- [required] A decorative leading icon is hidden from assistive technology; one that carries meaning has a text alternative (WCAG 1.1.1; code-standard rule 18).
- [required] An action that appears on hover also appears on focus, and its content stays while the pointer moves to it (WCAG 1.4.13 where it is extra content; 2.1.1).

**Build**
- [required] The parts are slots of one item, not components of their own (code-standard rule 13): Primer's `LeadingVisual`, `Description`, `TrailingVisual` and `TrailingAction`, Material's named slots (sources above).
- [required] An unavailable item keeps its place with `aria-disabled` where it must stay focusable, as Primer's item does (code-standard rule 62; [accessibility: menus, menu buttons and toolbars](../../code/accessibility.md#menus-menu-buttons-and-toolbars)).

**Check**
- *Script* could: compare each item's parts in one list and flag a row missing a part every other row has; flag a description not referenced by `aria-describedby`.
- *Judgement*: can a person scan the list and find the item by its first words?

**Sources.** Primer, Fluent, Carbon, Material, Cloudscape, Atlassian and GOV.UK as linked. They disagree only on whether a list keeps unavailable items.

## Selection and the current item

**Use when / don't use**
- [strong] Selection, where items are picked, and the current item, where one marks where the person is, are different states. Primer separates `selected` from `active`, "There should never be more than one active item" ([Primer shared.ts](https://github.com/primer/react/blob/main/packages/react/src/ActionList/shared.ts)); MUI has `selected` ([MUI ListItemButton source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/ListItemButton/ListItemButton.js)); Atlassian `isSelected` ([Atlassian menu types](https://unpkg.com/@atlaskit/menu/dist/types/types.d.ts)).
- [moderate] Don't mix single and multiple selection in one list. Primer: "Don't mix single select and multi-select of selections in the same list" ([Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/)).

**How**
- [strong] **Selection mode is set on the list.** Primer `selectionVariant` `single`, `radio` or `multiple`; Fluent `selectionMode`; React Aria `selectionMode` with `selectionBehavior` ([Primer shared.ts](https://github.com/primer/react/blob/main/packages/react/src/ActionList/shared.ts), [Fluent List types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-list/library/src/components/List/List.types.ts), [React Aria GridList.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/GridList.tsx)).
- [contested] **How a selected item shows: a checkbox or a highlight.** Spectrum 2's ListView defaults to `selectionStyle="checkbox"` and offers `highlight` ([Spectrum 2 ListView.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/ListView.tsx)). Fluent draws a checkbox `checkmark` slot ([Fluent useListItem](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-list/library/src/components/ListItem/useListItem.tsx)). Primer draws a check icon for single selection and a checkbox for multiple, in front of the item ([Primer Selection.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Selection.tsx)). MUI tints the row ([MUI ListItemButton source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/ListItemButton/ListItemButton.js)).
- [strong] **The current item** is marked with `aria-current` and a visible indicator beyond colour. Primer's NavList takes `aria-current="page"` and draws a bar beside the active item ([Primer NavList source](https://github.com/primer/react/blob/main/packages/react/src/NavList/NavList.tsx), [Primer ActionList CSS](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.module.css)); the rule is code-standard rule 64's.
- [moderate] **Selection as the main action or a secondary one.** Fluent: when selection is the only action, a click anywhere selects. When the item has its own action, a click runs it and Space toggles selection ([Fluent List usage](https://fluent2.microsoft.design/components/web/react/core/list/usage)). React Aria's `onAction` beside selection does the same ([React Aria GridList.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/GridList.tsx)).

**Cases**
- A settings sidebar where the open section is tinted and nothing else says so → `aria-current` and a bar or weight beside the tint.
- A file list where a click opens the file and a checkbox selects it → selection as a secondary action: the row's action opens, Space or the checkbox selects.
- A list mixing check rows with radio rows → two groups, each with its heading, as Primer asks.

**Accessibility**
- [required] Selected and current differ from rest by more than colour (WCAG 1.4.1; figma-standard rule 61).
- [required] Selection is exposed: `aria-selected` on options, `aria-checked` on menu items, `checked` on checkboxes (WCAG 4.1.2). Primer picks the attribute from the item's role ([Primer Item.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)).

**Build**
- [required] The current item's link carries `aria-current`, styled from that attribute (code-standard rules 9 and 64).
- [required] A selection list is a listbox, or a list of checkboxes, as [selection: multi-select](../patterns/selection.md#multi-select) builds it; the item roles and keys are the [listbox](listbox.md) page's.

**Check**
- *Script* could: flag more than one `aria-current` in one list; flag a list with both `aria-checked` radio and checkbox items and no group between them.
- *Judgement*: with colour removed, can a person still tell which item is selected and which is current?

**Sources.** Primer, Fluent, React Aria, Spectrum 2, MUI and Atlassian as linked. They agree selection is set on the list; they split on checkbox or highlight.

## Row sizes, dividers and groups

**What good looks like**
- [strong] Rows have a minimum height that grows with wrapped text, on a short ladder of sizes. Carbon: "list item row heights can vary based on the amount of content" ([Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).

**How**

One-line row heights in CSS px, read from source or docs on 22 December 2026, the default in bold.

| System | Heights | How set |
|---|---|---|
| [Primer ActionList](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.module.css) | 28, **32**, 40 | a 20px text row plus `control-*-paddingBlock` ([Primer size tokens](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/size.json5)) |
| [Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/) | 32, 40, **48**, 64 | `size` `sm` to `xl` |
| [Spectrum 2 ListView](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/ListView.tsx) | **40**; 50 at large scale | `minHeight` |
| [Material 3](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-list.scss) | **56**, 72, 88 | one, two and three lines |

- [moderate] **Desktop systems step 32 to 48; Material sizes by line count.** Primer, Carbon and Spectrum put their default between 32 and 48; Material's 56, 72 and 88 are one, two and three lines (table above). How a row's height binds is [tokens: height tokens](../../code/tokens.md#height-tokens).
- [contested] **Dividers by default, or on request.** Spectrum 2 draws a 1px bottom border on every row, dropping the last one when quiet ([Spectrum 2 ListView.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/ListView.tsx)). Primer's `showDividers` defaults to false: "make sure they truly make the presented information easier to parse, instead of only increasing visual clutter" ([Primer shared.ts](https://github.com/primer/react/blob/main/packages/react/src/ActionList/shared.ts), [Primer ActionList guidelines](https://primer.style/product/components/action-list/guidelines/)). MUI takes a `divider` prop per item ([MUI ListItemButton source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/ListItemButton/ListItemButton.js)).
- [moderate] **Inset or full-bleed rows.** Primer's `variant` is `inset`, `horizontal-inset` or `full` ([Primer shared.ts](https://github.com/primer/react/blob/main/packages/react/src/ActionList/shared.ts)); Carbon's `isInset` insets the rulers ([Carbon ContainedList source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ContainedList/ContainedList.tsx)).
- [moderate] **Groups under headings.** Primer `Group` with `GroupHeading`; Carbon stacks several lists, each with its `label`, 16px apart on a page and flush in a popover ([Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).
- [weak] **A list in a persistent place and one in an overlay differ.** Carbon's `kind` is `on-page` or `disclosed`, the second with a shaded header for popovers ([Carbon ContainedList source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ContainedList/ContainedList.tsx)).

**Cases**
- A list whose two-line rows are clipped at a fixed 48px → a minimum height; the row grows with its description.
- Dividers on a list of six one-line rows with plenty of space → Primer's test: do they make it easier to parse, or add clutter?
- A list of 40 settings in four kinds → four groups, each with a heading, not one list with dividers.

**Accessibility**
- [required] A row's height is a minimum, so text at 200% or with WCAG 1.4.12 spacing wraps and is never clipped (WCAG 1.4.4, 1.4.12; code-standard rule 54).
- [required] A group with a heading is named by it: Carbon's `ul` takes `aria-labelledby` from its label (source above) (WCAG 1.3.1).
- [required] A divider is decoration: a border, or an element with `role="separator"` only between groups (WCAG 1.3.1). Primer's `Divider` is between groups or items, not inside one.

**Build**
- [required] Row height is `min-block-size` in rem, read from the shared height step (code-standard rule 54; [tokens: height tokens](../../code/tokens.md#height-tokens)).
- [moderate] A group is a nested `ul` under a heading, or a list labelled by its heading with `aria-labelledby`; Primer renders `Group` as a `li` holding a heading and a `ul` ([Primer ActionList index](https://github.com/primer/react/blob/main/packages/react/src/ActionList/index.ts)).
- [moderate] Size, inset and dividers are attributes on the list, set once for all its items (code-standard rule 9), as Primer's `data-variant` and `data-dividers` are ([Primer List.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/List.tsx)).

**Check**
- *Script* could: flag a list item with a fixed `height` rather than a minimum; at 200% text, flag a row whose content overflows.
- *Judgement*: do the dividers and groups make the list easier to scan?

**Sources.** Primer, Carbon, Spectrum 2, Material and MUI source and docs as linked. They agree on a minimum height; they split on dividers by default.

## In Figma

Ten official kits were read on 22 December 2026, at each set's default variant: the Primer, Material 3, Fluent 2, Carbon, Cloudscape, Elastic, PatternFly, Atlassian, Codex and USWDS kits. Seven draw a list; Atlassian and Codex draw only menu items, USWDS only an icon list.

**Layers**
- [required] Auto layout throughout: `List` holds `Item` instances; each item holds `Leading visual`, a `Content` column of `Label` over `Description`, `Trailing visual` and `Trailing action`, in the code's order (figma-standard rules 9, 10, 33 and 51).
- [strong] The item is its own set, placed in a list. The Material 3 kit has `List` and `List item`, the Elastic kit `List group` and `List group item`. The PatternFly kit has `Simple list group` and its items, the Cloudscape kit `List` and `List item`; the Fluent 2 kit draws only `ListItem`.
- [required] Items in a list fill a slot, so each keeps its own text when its variant changes (figma-standard rule 38). The Material 3 kit's list item carries a slot.
- [moderate] Group headings and dividers are sets of their own: the Primer kit has `GroupHeading` and `Divider` sets, the PatternFly kit a `List heading`.
- [moderate] A row ends in a 1px divider, drawn as the item's bottom stroke where the code draws a border. The Cloudscape kit's item binds its bottom stroke to a divider width token; the Primer kit toggles a divider by a boolean.

**Properties**
- [required] `Label` is a text property; `Show description` sits directly above `Description` (figma-standard rules 5, 21 and 37).
- [moderate] Leading and trailing visuals are revealed by booleans and filled by instance swaps: the Primer kit's `leading`, `trailing` and description swaps, the Material 3 and Atlassian kits' leading and trailing booleans (figma-standard rule 5).
- [moderate] Selection mode sits on the list, as code has it: the Primer kit's `ActionList` takes `selectionVariant` `none`, `single` or `multiple`, read the same by its Code Connect file ([Primer ActionList.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.figma.tsx)).
- [moderate] Line count: the Fluent 2 kit's item has a one- or two-line axis, the Material 3 kit's list a False/True `Multi-line` axis. Neither is a code prop; the row grows with its text (figma-standard rule 56).

**Variants and states**
- [required] An interactive item's axes are `Size → Variant → Selected → Current → Disabled → State`, in that order. `State` runs `Rest → Focus → Hover → Press`, with `Loading` last where code has `loading` (figma-standard rules 1 to 4 and 58). A static item has no `State` axis (figma-standard rule 35).
- [contested] **One item set, or one per kind.** The Primer kit splits the item into twelve sets: default, single select and multi select, each with inactive and loading copies, plus a select-panel single select, danger and trailing action. Its Code Connect file maps several sets to one `ActionList.Item` ([Primer ActionList.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.figma.tsx)). The Material 3, Fluent 2, Elastic and PatternFly kits draw one item set with axes. figma-standard rule 56 takes one set, mirroring code's one item.
- [contested] **Selected on `State`, or beside it.** The PatternFly kit puts `Selected` on its state axis, the Elastic kit `Active`. The Material 3 kit has a separate `Selected`, the Fluent 2 kit `Active`, the Primer kit `currentSelection`. figma-standard rule 1 keeps `State` for pointer states, so `Selected` and `Current` are axes of their own.
- [required] Selected and current differ from rest by more than fill: a check, a bar or a weight (figma-standard rule 61).
- [required] Focus is drawn on every interactive item (figma-standard rule 39); the Primer, Fluent 2 and Atlassian kits draw it.
- [moderate] `Size` only where the code sizes items: the Primer kit's small, medium and large, the Carbon kit's `XL` to `S` (figma-standard rule 6).

Default row heights in the kits, in px: Primer 32, Elastic 32, PatternFly 29, Material 3 48 minimum, Cloudscape 56, Carbon 64 at its default `XL`; the Atlassian and Codex menu items 32 and 34. The Carbon kit's default is `XL`, where its code's is `lg` ([Carbon contained list](https://carbondesignsystem.com/components/contained-list/usage/)).

**Tokens**
- [required] The list and its items are bound as figma-standard rules 24, 28 and 29 ask: padding, gap, radius, fill, stroke and the divider's width.
- [required] A state variant binds its own state's tokens (figma-standard rule 48); selected-and-hovered binds the hover token over the selected fill.
- [weak] Binding varies in the kits: the Fluent 2 kit binds padding, gap, radius and fill on its item root. The Material 3 kit binds radius, the Carbon kit fill and stroke only; the Primer and Atlassian roots bind none.
- [required] Component tokens, where the project has them, follow figma-standard rule 49.

**Check**
- *Script*: figma-components-audit runs the rules cited above; the contract lists the item's axes, so a value with no code counterpart shows in the parity report.
- *Judgement*: with colour removed, can a designer tell selected, current and rest apart?

**Sources.** The Primer, Material 3, Fluent 2, Carbon, Cloudscape, Elastic, PatternFly, Atlassian, Codex and USWDS kits, read 2026-12-22, at each set's default variant; child layers' bindings were not read. Primer's Code Connect file for the item split.

## Alignment with code

**Structure**
- [strong] Code splits the list into a container and an item, with the item's parts as slots: Primer `ActionList` and `ActionList.Item`, Fluent `List` and `ListItem`, Material `md-list` and `md-list-item`, Carbon `ContainedList` and `ContainedListItem`, MUI `List`, `ListItem` and `ListItemButton`, Spectrum `ListView` and `ListViewItem` (sources above). Cloudscape alone takes items as data through `renderItem` ([Cloudscape List interfaces](https://github.com/cloudscape-design/components/blob/main/src/list/interfaces.ts)).
- [moderate] A link item is its own component in Primer (`LinkItem`) and a `type` value in Material (`link`); a navigation list is its own component in Primer (`NavList`) (sources above).

**Mapping**
- [required] Each Figma axis maps to one attribute, property or pseudo-class, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Size` on the item | `size` (Primer), on the list in Carbon |
  | `Selected=True` | `selected`; `aria-selected` or `aria-checked` by role |
  | `Current=True` | `aria-current` on the item's link |
  | `Disabled=True` | `disabled`, or `aria-disabled` where focus stays |
  | `State=Hover`, `Press`, `Focus` | `:hover`, `:active`, `:focus-visible` on the item's `button` or `a`, set by the browser |
  | `Variant=Danger` | `variant="danger"` (Primer) |
  | `Label`, `Description` | children and the description slot, tied with `aria-describedby` |
  | `Leading visual`, `Trailing visual`, `Trailing action` | the slots of the same names; whether shown is whether passed |
  | `Show dividers`, `Inset` on the list | `showDividers`, `variant` (Primer); `isInset` (Carbon) |

**States**
- [required] Hover, Press and Focus are the browser's on the item's native `button` or `a` (code-standard rule 9). A static item has none, so it has no `State` axis.
- [required] Selected, current, disabled and loading are set by props, as the mapping says (code-standard rule 9).
- [moderate] React Aria sets every state as a data attribute on the row: `data-selected`, `data-disabled`, `data-hovered`, `data-pressed`, `data-focus-visible` ([React Aria GridList.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/GridList.tsx)).
- [moderate] Code reaches a selected item that is also hovered or focused: MUI styles `selected` with hover and focus layered on top ([MUI ListItemButton source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/ListItemButton/ListItemButton.js)).

**Differences**

- [contested] One `Item` set where the Primer kit draws twelve, for the reason [In Figma](#in-figma) gives (figma-standard rule 56); its Code Connect file reads each set as one `ActionList.Item` with `selected` and `size` ([Primer ActionList.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.figma.tsx)).
- [required] `Selected` and `Current` are axes of their own where the PatternFly and Elastic kits fold them into `State` (figma-standard rule 1).
- [moderate] Line count is no axis, though the Fluent 2 and Material 3 kits draw one: code's row grows with its text ([Row sizes, dividers and groups](#row-sizes-dividers-and-groups)).
- [moderate] Selection mode is on the list in code (Primer `selectionVariant`, Fluent `selectionMode`); an item's selected look follows it. So the list sets its items' selection kind, never each item (figma-standard rule 7).

**Check**
- *Script*: the component contract lists the list and item sets beside the code's components and props; an axis with no prop shows in the parity report (design-code-parity).
- *Judgement*: does each Figma item set match one code item, and does the item's interactive element match its role?

**Sources.** Primer, Fluent, Material, Carbon, MUI, Spectrum, React Aria and Cloudscape source as linked.

## In code

**Element**
- [required] `ul` or `ol` of `li`; an action is a native `button` or `a` inside the `li` (code-standard rules 1 and 8). A selection list is a `listbox` with `option` items ([selection: visible listbox](../patterns/selection.md#visible-listbox)).
- [contested] Systems split on the item's element. Primer and Carbon render `li` > `button`; MUI's `ListItemButton` renders a `div` with `role="button"` ([MUI ListItemButton source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/ListItemButton/ListItemButton.js)); Material renders the `button` or `a` itself with `role="listitem"`, which hides the button role, and marks it as a known gap (b/265339866) ([Material Web list-item.ts](https://github.com/material-components/material-web/blob/main/list/internal/listitem/list-item.ts)). code-standard rule 8 takes the native element inside the `li`.

**Props**
- [strong] On the list: selection mode, size or density, dividers, inset, and a name. Primer `selectionVariant`, `showDividers`, `variant`; Fluent `selectionMode`, `navigationMode`; Carbon `size`, `kind`, `isInset`, `label`; MUI `dense`, `disablePadding`, `subheader` (sources above).
- [strong] On the item: `selected`, `disabled`, an action (`onSelect`, `onClick`, `onAction` or `href`), and the slots. Primer adds `active`, `variant="danger"`, `inactiveText`, `loading` and `size`; Atlassian `isSelected`, `isDisabled`, `iconBefore`, `iconAfter`, `description` (sources above).

**Check**
- *Script*: axe's `list` and `listitem` rules flag a `ul` with children other than `li` and an orphaned `li`; the parity loop compares each item variant with its frame (design-code-parity).
- *Judgement*: is the list the simplest form that does the job: static, one action per item, a listbox, or a grid?

**Sources.** Primer, Carbon, MUI, Material, Fluent and Atlassian source as linked; the HTML `ul` element; axe-core's list rules.
