# Menu

A menu is a list of actions or options that opens from a button or a right-click and closes once one is chosen: the APG menu button and menu, Carbon's Menu, Primer's ActionMenu, Atlassian's DropdownMenu, React Aria's Menu, Radix's DropdownMenu and Material's `md-menu`. This page owns the action menu as a component, in design, in Figma and in code: when a menu beats a select or a list of links, its items (plain, checkbox and radio), groups and separators, opening, focus and keys, submenus, and its width. What stays elsewhere: which trigger to use (a menu button, a split button, an overflow menu) and the three-item floor are [button: *Split buttons and overflow menus*](button.md#split-buttons-and-overflow-menus); a site's navigation menus and the account menu are [menus](../patterns/menus.md); where any popup sits, flips and scrolls is [popover: *Placement*](popover.md#placement); when a toolbar's controls move into a menu is [toolbar: *Overflow*](toolbar.md#overflow); the no-script path and the code's tests are [code accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars), and the one-tab-stop model is [code accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex). Related: [button](button.md), [popover](popover.md), [listbox](listbox.md), [select](select.md), [toolbar](toolbar.md).

```kb-facts
{
  "kind": "menu",
  "parts": [
    { "part": "trigger", "element": "button", "role": "button", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-haspopup=menu", "aria-expanded", "aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space", "ArrowDown", "ArrowUp"], "focus": ["self"] },
    { "part": "menu", "element": null, "role": "menu", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-labelledby", "aria-label", "aria-activedescendant", "aria-orientation"], "pseudo": [":popover-open"], "keys": ["ArrowDown", "ArrowUp", "Home", "End", "Printable", "Escape", "Tab"], "focus": ["roving", "active-descendant"] },
    { "part": "item", "element": null, "role": "menuitem", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-disabled", "aria-haspopup=menu", "aria-expanded", "aria-posinset", "aria-setsize"], "pseudo": [":hover", ":focus-visible"], "keys": ["Enter", "Space", "ArrowRight", "ArrowLeft"], "focus": ["roving"],
      "or": [{ "when": "href", "element": "a[href]", "aria": ["aria-current", "aria-posinset", "aria-setsize"] }] },
    { "part": "checkbox item", "element": null, "role": "menuitemcheckbox", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-checked", "aria-disabled"], "pseudo": [":hover", ":focus-visible"], "keys": ["Space", "Enter"], "focus": ["roving"] },
    { "part": "radio item", "element": null, "role": "menuitemradio", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-checked", "aria-disabled", "aria-posinset", "aria-setsize"], "pseudo": [":hover", ":focus-visible"], "keys": ["Space", "Enter"], "focus": ["roving"] },
    { "part": "group", "element": null, "role": "group", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-labelledby", "aria-label"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "separator", "element": null, "role": "separator", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/", "https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/examples/menu-button-links/", "https://www.w3.org/WAI/ARIA/apg/patterns/menubar/", "https://www.w3.org/TR/wai-aria-1.2/#menu", "https://www.w3.org/TR/wai-aria-1.2/#menuitem", "https://www.w3.org/TR/wai-aria-1.2/#menuitemcheckbox", "https://www.w3.org/TR/wai-aria-1.2/#menuitemradio", "https://www.w3.org/TR/wai-aria-1.2/#separator"]
}
```

## Overview

**Use when / don't use**
- [strong] Use a menu for a set of actions or functions behind one control. The APG: "A menu is a widget that offers a list of choices to the user, such as a set of actions or functions." ([APG menu and menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)). Carbon: "Menus can be opened from components such as menu buttons or through right-clicking." ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)). React Aria: "A menu displays a list of actions or options that a user can choose." ([React Aria Menu](https://react-aria.adobe.com/Menu)).
- [strong] Don't use a menu for a value a form submits, for site navigation, or for many inputs at once: [menu, select or navigation](#menu-select-or-navigation).
- [weak] A menubar is the same items and keys kept on screen, as in a desktop application: "A menu that is visually persistent is a menubar" (APG menu and menubar). None of the systems read ships one for the web; this page covers the menu a button opens.

**Anatomy**
- [strong] A trigger, the menu's surface, and its items; optionally group labels, separators, a leading icon, a trailing shortcut or submenu caret, and a check mark on selectable items. Carbon's anatomy names the trigger, action item, divider, submenu indicator, keyboard shortcut, menu, selected item and submenu ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)). React Aria's names the trigger, menu, section header, item label, description and keyboard shortcut ([React Aria Menu](https://react-aria.adobe.com/Menu)). Radix exports `Trigger`, `Content`, `Item`, `CheckboxItem`, `RadioItem`, `Group`, `Label`, `Separator` and `Sub` ([Radix DropdownMenu docs source](https://raw.githubusercontent.com/radix-ui/website/main/data/primitives/docs/components/dropdown-menu.mdx)).
- [strong] The trigger reads as a menu button: "It is often styled as a typical push button with a downward pointing arrow or triangle" ([APG menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)); an overflow trigger is an icon button, Carbon's "Icon button" plus "Menu" ([Carbon menu buttons usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu-buttons/usage.mdx)), named as [button: *Icon-only buttons*](button.md#icon-only-buttons) says.
- [required] The menu takes its name from what opened it: the menu has "aria-labelledby set to a value that refers to the menuitem or button that controls its display" ([APG menu and menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/); WCAG 4.1.2).

## Menu, select or navigation

**Use when / don't use**
- [strong] A menu acts; a select or a listbox sets a value. WAI-ARIA scopes the role: "The menu role is appropriate when a list of menu items is presented in a manner similar to a menu on a desktop application." ([WAI-ARIA 1.2 menu](https://www.w3.org/TR/wai-aria-1.2/#menu)). Carbon sends a static list submitted with a form, and filtering, to its dropdown instead of a menu ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)); a value picked from a list is [listbox](listbox.md) or [select](select.md).
- [strong] A site's navigation is links behind disclosure buttons, never a `menu`. The APG's own navigation example "does not use the menu role because it does not provide the complex functionality that assistive technologies expect in a widget that has the menu role" ([APG disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/)); [menus](../patterns/menus.md) owns that distinction.
- [moderate] Many or complex inputs go in a popover or a dialog, not a menu. Carbon sends "many or complex inputs" to its popover ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)). Primer: "If you want to present filterable data open a Dialog instead of a submenu." ([Primer ActionMenu guidelines](https://primer.style/product/components/action-menu/guidelines/)).

**How**
- [moderate] An item may still open a page among the commands. The APG lists a navigation menu button among its examples ([APG menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)), React Aria renders a `MenuItem` with `href` as a link ([React Aria Menu](https://react-aria.adobe.com/Menu)), and Atlassian's menus serve "navigation or command menus" ([Atlassian dropdown menu usage](https://atlassian.design/components/dropdown-menu/usage)). The test is the whole list: a list of the product's places is navigation; a list of commands with a page among them is a menu.
- [weak] A context menu opened by a right-click repeats actions reachable another way; Carbon describes it as "related to the selected content or element it was triggered from" ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)), and React Aria's `trigger="contextMenu"` also opens it by long press and the platform's keyboard shortcut ([React Aria Menu](https://react-aria.adobe.com/Menu)).

**Cases**
- A "Sort by" list whose choice is shown on the trigger and kept → a select, or radio items in a menu if the choice acts at once.
- A header `Products` list of pages → disclosure navigation ([menus](../patterns/menus.md)).
- A filter panel with a search field and checkboxes in a menu → a popover or a dialog.

**Accessibility**
- [required] The role promises the keys: a `menu` without its arrow keys fails 2.1.1, and on a list of links it misstates what the list is (WCAG 4.1.2; [code accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars)).

**Build**
- [strong] A list of places is a `nav` of links behind a `button` with `aria-expanded`; a list of commands is this page's menu (APG disclosure navigation, above).

**Check**
- *Script:* could flag `role="menu"` whose items are all links to other pages.
- *Judgement:* does choosing an item do something now, or set a value kept for later?

**Sources:** WAI-ARIA 1.2 and the APG; Carbon, Primer, React Aria and Atlassian docs as linked.

## Items, groups and separators

**Use when / don't use**
- [moderate] A checkbox item toggles an option in place, a radio item picks one of a set. WAI-ARIA's radio item is one "in a set of elements with the same role, only one of which can be checked at a time" ([WAI-ARIA 1.2 menuitemradio](https://www.w3.org/TR/wai-aria-1.2/#menuitemradio)). Carbon: "Single-select or multi-select has the same visual with the checkmark in front of the menu item." ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)).
- [weak] Icons on all items or none; no form controls inside an action menu ([Primer ActionMenu](https://primer.style/product/components/action-menu/guidelines/)).
  - React Aria too: "Interactive elements (e.g. buttons) within menu items are not allowed." ([React Aria Menu](https://react-aria.adobe.com/Menu)). Primer on icons: "If any item in the menu does not have a corresponding icon, then all items in that menu should be presented without icons." (Primer ActionMenu).

**How**
- [moderate] About a dozen items at most. Carbon: "keep the list length manageable by including no more than 12 items" for context and overflow menus, and under five behind a menu button ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)). Atlassian: "Use the dropdown menu when you have 5-15 items to choose from." ([Atlassian dropdown menu usage](https://atlassian.design/components/dropdown-menu/usage)). NN/g puts it at fewer than 10 to 12, with no submenus in a split button ([NN/g split buttons](https://www.nngroup.com/articles/split-buttons/)).
- [moderate] The most used first. Carbon: "place the ones used most often at the top" (Carbon menu usage). Atlassian puts the most selected option at the top, if known (Atlassian dropdown menu usage). NN/g: popular first when the list is short, alphabetical when it is long (NN/g split buttons).
- [strong] Related items in groups, split by separators or under a group label. Carbon groups a long menu "into sections, separated by divider lines" (Carbon menu usage); Atlassian titles each group (Atlassian dropdown menu usage); React Aria's `MenuSection` takes a `Header`, or an `aria-label` when it has none ([React Aria Menu](https://react-aria.adobe.com/Menu)).
- [weak] Destructive items last, after a divider, in danger text.
  - Carbon's `kind="danger"` and Primer's `variant="danger"` style such an item ([Carbon MenuItem source](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Menu/MenuItem.tsx), [Primer ActionList types](https://github.com/primer/react/blob/main/packages/react/src/ActionList/shared.ts)), and Carbon's dividers set apart actions "that might have a significant impact on the user's data" (Carbon menu usage).
- [required] Unavailable menu items follow design-standard rule 5.
  - Carbon agrees: "Actions that are permissions-based should be hidden if it is never possible for a user to perform that action." (Carbon menu usage).
- [weak] An item that is shown but cannot act now says why in the item: "The text explaining the inactive state is displayed directly in the item, not in a tooltip." ([Primer ActionMenu guidelines](https://primer.style/product/components/action-menu/guidelines/)).
- [strong] A keyboard shortcut shows at the item's end as a hint, and the trailing slot holds only that or a submenu caret. Carbon's `shortcut` "will only render it as a hint but not actually register the shortcut" ([Carbon MenuItem source](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Menu/MenuItem.tsx)); React Aria places a `Keyboard` in the item ([React Aria Menu](https://react-aria.adobe.com/Menu)); Primer: "Avoid using trailing visuals to add additional interactions, which reserves them for submenu indicators or keyboard shortcuts." ([Primer ActionMenu guidelines](https://primer.style/product/components/action-menu/guidelines/)).
- [weak] Action items are verbs. Atlassian: "use verbs and verb phrases to describe the action that occurs when the item is chosen" ([Atlassian dropdown menu usage](https://atlassian.design/components/dropdown-menu/usage)).

**Cases**
- A "More" menu whose items change with the row → one fixed order; non-applicable items disabled (design-standard rule 5).
- `Delete` sits between `Rename` and `Duplicate` → last, after a separator, in danger text.
- Three items with icons and one without → drop the icons, or give the fourth one.
- A toggle switch inside a menu item → a checkbox item.

**Accessibility**
- [required] A checked item exposes it: "When a menuitemcheckbox or menuitemradio is checked, aria-checked is set to true." ([APG menu and menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/); WCAG 4.1.2); a check mark alone is colour-free but silent.
- [required] "A separator in a menu is not focusable or interactive." (APG menu and menubar; WCAG 2.4.3).
- [strong] A group is named: Primer gives each section `role="group"` with an accessible name ([Primer ActionMenu accessibility](https://primer.style/product/components/action-menu/accessibility/)), React Aria labels a section by its header or `aria-label` (React Aria Menu), and Carbon names its groups with `aria-label` (Carbon MenuItem source).

**Build**
- [required] An unavailable item carries `aria-disabled="true"` on the item itself (code-standard rule 62) and keeps its place in the menu (design-standard rule 5).
- [weak] A destructive item last sits after a `role="separator"` (Carbon, in *How* above).
- [strong] Item roles by what the item does: `menuitem`, `menuitemcheckbox`, `menuitemradio`, inside a `menu` or a `group` in one. Primer infers `menuitemradio` from single selection and `menuitemcheckbox` from multiple ([Primer ActionList Item source](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)); Carbon renders `MenuItemSelectable` as `menuitemcheckbox` and its radio group's items as `menuitemradio` ([Carbon MenuItem source](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Menu/MenuItem.tsx)); Radix ships `CheckboxItem` and `RadioItem` (Radix DropdownMenu docs source, linked in *Overview*).
- [strong] An item that opens a page (*Overview*) is an `a href` that keeps `role="menuitem"`, the menu's roving focus and its keys: the APG's navigation menu button marks its items `<a role="menuitem" href>`, and Space or Enter "Activates the menu item, which is equivalent to activating the link element from which the menu item is made." ([APG navigation menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/examples/menu-button-links/)). Material Web's `md-menu-item` with `href` renders an `a` carrying its `menuitem` role ([Material Web menu item source](https://raw.githubusercontent.com/material-components/material-web/main/menu/internal/menuitem/menu-item.ts)); React Aria's `MenuItem` renders `dom.a` when given `href` ([React Aria Components Menu.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Menu.tsx)) with `role="menuitem"` ([React Aria useMenuItem source](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/menu/useMenuItem.ts)); Primer's `ActionList.LinkItem` gives its `li` `role="none"` ([Primer ActionList Item source](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)) and the item's role to its `a` ([Primer ActionList LinkItem source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionList/LinkItem.tsx)). An unavailable one is written as code-standard rule 62 says, so the `a[href]` form carries no `aria-disabled`.

**Check**
- *Script:* tools/ui-check/check.mjs reads design-standard rule 5 for menus. Could: flag a menu over 12 items, an item holding a `button` or `input`, and a checkbox item with no `aria-checked`.
- *Judgement:* is the destructive item last and set apart, and does every unavailable item say why?

**Sources:** WAI-ARIA 1.2 and the APG; Carbon, Primer, React Aria, Atlassian and Radix docs and source as linked; NN/g's [split buttons](https://www.nngroup.com/articles/split-buttons/) for the item count. Systems differ on the cap (12, 15) and on hiding versus disabling; design-standard rule 5 decides the second.

## Opening, focus and keys

**Use when / don't use**
- [strong] The whole APG keyboard model or no menu role: "A menu button is a button that opens a menu as described in the Menu and Menubar Pattern" ([APG menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)); Radix adheres to it by name ([Radix DropdownMenu docs source](https://raw.githubusercontent.com/radix-ui/website/main/data/primitives/docs/components/dropdown-menu.mdx)), and Carbon's and Primer's keyboard pages follow it ([Carbon menu accessibility](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/accessibility.mdx), [Primer ActionMenu accessibility](https://primer.style/product/components/action-menu/accessibility/)).

**How**
- [strong] On opening, focus goes to the first item: "When a menu opens, or when a menubar receives focus, keyboard focus is placed on the first item." ([APG menu and menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)). Carbon: "When the menu is open, the first item takes focus." (Carbon menu accessibility). Material's `defaultFocus` is the first item by default ([Material Web menu](https://raw.githubusercontent.com/material-components/material-web/main/docs/components/menu.md)).
- [strong] Up and Down move between items, Home and End go to the ends, and a typed character moves to the next item "whose label begins with that printable character" (APG menu and menubar). Radix and Material ship type-ahead (Radix DropdownMenu docs source; Material Web menu).
- [weak] Wrapping at the ends is optional: the APG moves "optionally wrapping" (APG menu and menubar), and Radix's `loop` is off by default (Radix DropdownMenu docs source).
- [strong] Choosing an item acts and closes the menu: "When a user activates a choice in a menu, the menu usually closes unless the choice opened a submenu." (APG menu and menubar). Carbon: "Once users activate or select a menu item, the menu closes." ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)). Primer closes after a selectable item too (Primer ActionMenu accessibility).
- [contested] **A checkable item: close or stay open.** The APG's optional Space on a checkbox or radio item "changes the state without closing the menu" (APG menu and menubar). Primer closes: "the focused item is checked/unchecked, and the ActionMenu is closed" (Primer ActionMenu accessibility); React Aria and Material close by default and offer to stay open, `shouldCloseOnSelect` ("Whether the menu should close when the menu item is selected.", [React Aria Menu](https://react-aria.adobe.com/Menu)) and `keepOpen` ("Keeps the menu open if clicked or keyboard selected.", Material Web menu).
- [strong] Escape closes the menu and returns focus to the trigger (APG menu and menubar; Radix DropdownMenu docs source; Carbon menu usage).
- [contested] **Tab: close, or trap.** The APG closes: on an item, Tab and Shift + Tab "move focus out of the menu or menubar, and close all menus and submenus" (APG menu and menubar). Primer closes the menu when focus leaves by Tab (Primer ActionMenu accessibility), and Material closes on focus out unless `stayOpenOnFocusout` is set (Material Web menu). Atlassian: "The menu has a focus lock which traps the focus within the menu." ([Atlassian dropdown menu usage](https://atlassian.design/components/dropdown-menu/usage)). Radix's `modal`, on by default, makes everything outside the menu inert (*In code*).
- [strong] Disabled items stay in the arrow order. The APG: "Disabled menu items are focusable but cannot be activated." (APG menu and menubar). Primer keeps its inactive items focusable: "Inactive menu items must still be focusable and may execute actions" (Primer ActionMenu accessibility).
- [weak] Selection persists: "The menu item retains its selected or unselected state when the menu is opened again." (Carbon menu accessibility).

**Cases**
- The menu opens and focus stays on the trigger → focus the first item.
- Escape closes the menu and focus lands on `body` → return it to the trigger.
- Tab from an open menu moves on with the menu still drawn → close it on focus out.
- Arrow keys skip a greyed item → keep it in the order, `aria-disabled`.

**Accessibility**
- [required] 4.1.2: the trigger exposes `aria-haspopup` and `aria-expanded` (W3C [menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)); a composite menu role ships with its arrow keys or not at all (a [code candidate](../../code/candidates.md)).
- [strong] 2.1.1: Enter, Space (optionally Down Arrow) open and focus the first item; optionally Up Arrow opens and focuses the last; Escape closes and returns focus.
- [required] A `details` menu meets code-standard rule 19; check the Popover API first (code-standard rule 8).
- [required] Each item is at least 24 by 24 CSS pixels, or set apart so that a 24-pixel circle centred on each crosses no other item or its circle (WCAG 2.5.8); items stacked with no gap between them meet it only at the size.
- [weak] Primer asks for the size with no spacing exception: "Every menu item must have a minimum target size of 24×24 CSS pixels." ([Primer ActionMenu accessibility](https://primer.style/product/components/action-menu/accessibility/)).

**Build**
- [strong] **Menu button** ([APG menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)): the trigger is a `button` with `aria-haspopup="menu"`, `aria-expanded` and `aria-controls` naming the list. A `popover` on the list gives open, Escape and light dismiss with no script (code-standard rule 8); the script adds `role="menu"`, the item roles and the APG keyboard model, all of it.
  ```html
  <button type="button" popovertarget="row-7-menu" aria-haspopup="menu"
          aria-expanded="false" aria-controls="row-7-menu">More actions for invoice 1042</button>
  <ul id="row-7-menu" popover>
    <li><button type="button">Duplicate</button></li>
    <li role="separator"></li><li><button type="button">Delete invoice</button></li></ul>
  ```
- [strong] One tab stop: items take `tabindex="-1"` and the script moves focus, or the menu keeps focus and points at the item with `aria-activedescendant`. The APG allows both ("Each item in the menu has tabindex set to -1", [APG menu and menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)); Radix moves focus by roving tabindex (Radix DropdownMenu docs source).
- [required] Without script, the `popover` list still offers every action as a list of buttons (code-standard rule 20), as [accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars) tests it; the Popover API gives Escape and light dismiss (code-standard rules 8 and 19).
- [required] The menu is one module for the product (code-standard rule 36; [javascript: *One implementation per behaviour*](../../code/javascript.md#one-implementation-per-behaviour)).

**Check**
- *Script:* could open each `aria-haspopup="menu"` trigger with Enter and assert focus on the first item and `aria-expanded="true"`, then Escape and assert focus back on the trigger.
- *Judgement:* with a screen reader, is each item's role and checked state announced as it is reached?

**Sources:** the APG; Carbon, Primer, Radix, React Aria, Material and Atlassian docs as linked. Systems split on a checkable item closing the menu and on Tab; both items are contested and name each side.

## Submenus

**Use when / don't use**
- [moderate] One level of submenu at most. Carbon: "Avoid multiple levels of nesting when it comes to submenus." ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)). Atlassian: "When using a nested menu, limit the menu to two layers wherever possible." ([Atlassian dropdown menu usage](https://atlassian.design/components/dropdown-menu/usage)).
- [weak] Not for filterable data: Primer opens a dialog instead of a submenu ([Primer ActionMenu guidelines](https://primer.style/product/components/action-menu/guidelines/)).

**How**
- [moderate] The parent item ends in a caret pointing the way the submenu opens. Carbon's submenu item carries "the caret icon on the right" (Carbon menu usage), and Primer reserves the trailing visual for submenu indicators (Primer ActionMenu guidelines).
- [moderate] A submenu opens on hover as well as on its keys: Carbon reveals it by hovering the caret item (Carbon menu usage), and Radix's `SubTrigger` opens it on pointer move ([Radix DropdownMenu docs source](https://raw.githubusercontent.com/radix-ui/website/main/data/primitives/docs/components/dropdown-menu.mdx)).

**Cases**
- Three levels of "Export" submenus → one level, or a dialog.
- A submenu that opens to the right in a right-to-left page → it opens toward the reading direction, and the keys flip with it.

**Accessibility**
- [required] The parent item says it opens a menu and whether it is open: "A parent menuitem has aria-haspopup set to either menu or true" ([APG menu and menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/); WCAG 4.1.2), with `aria-expanded` as Carbon sets it ([Carbon menu accessibility](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/accessibility.mdx)).
- [strong] Right Arrow, Enter or Space open the submenu and focus its first item; Left Arrow "closes the submenu and returns focus to the parent menuitem" (APG menu and menubar). Radix flips the pair by reading direction: it "opens or closes the submenu depending on reading direction" (Radix DropdownMenu docs source). Carbon and Primer map the same keys (Carbon menu accessibility; [Primer ActionMenu accessibility](https://primer.style/product/components/action-menu/accessibility/)).

**Build**
- [strong] A submenu is a `menu` nested in its parent item, which carries `aria-haspopup` and `aria-expanded`: Carbon nests a `ul` with `role="menu"` inside the item (Carbon menu accessibility), React Aria wraps the item in a `SubmenuTrigger` ([React Aria Menu](https://react-aria.adobe.com/Menu)), and Material places an `md-menu` in `md-sub-menu`'s `menu` slot ([Material Web menu](https://raw.githubusercontent.com/material-components/material-web/main/docs/components/menu.md)).

**Check**
- *Script:* could flag a `menu` nested deeper than two levels.
- *Judgement:* could the submenu's items sit in a group of the parent menu instead?

**Sources:** the APG; Carbon, Atlassian, Primer, Radix, React Aria and Material docs as linked.

## Size and width

**Use when / don't use**
- [contested] **A menu's width: most sit between a minimum near 112 to 160px and a maximum near 280 to 320px.** Material 112 and 280, in steps of 56 ([Flutter popup_menu.dart](https://github.com/flutter/flutter/blob/master/packages/flutter/lib/src/material/popup_menu.dart)); Carbon 10rem (12rem with icons) to 18rem ([`_menu.scss`](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/menu/_menu.scss)); Fluent 138 to 300 ([MenuPopover styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-menu/library/src/components/MenuPopover/useMenuPopoverStyles.styles.ts)); SLDS 6rem to 20rem, with min-width presets x-small 12rem to large 25rem ([dropdown](https://github.com/salesforce-ux/design-system/blob/master/ui/components/menus/dropdown/_index.scss)); Primer's overlay from 192px, sized small 256, medium 320, large 480, xlarge 640 ([Overlay CSS](https://github.com/primer/react/blob/main/packages/react/src/Overlay/Overlay.module.css)). Against them, Atlassian's runs from 160 to 800 ([dropdown CSS](https://unpkg.com/@atlaskit/dropdown-menu@22.1.0/dist/es2019/dropdown-menu-top-layer.compiled.css)), Primer's goes to 640, and shadcn and Chakra set only an 8rem minimum, no maximum.
- [contested] **A menu as wide as its trigger, or sized to its items.** By default Ant's dropdown takes at least its trigger's width ([rc-dropdown](https://github.com/react-component/dropdown/blob/master/src/Dropdown.tsx)), as does Cloudscape's button dropdown ([internal.tsx](https://github.com/cloudscape-design/components/blob/main/src/button-dropdown/internal.tsx)); Atlassian (`shouldFitContainer`), Fluent (`matchTargetSize`) and Mantine (`width="target"`) offer it as an option; Material, Carbon, Primer, shadcn and Radix size the menu to its items. A combobox's list is the exception, matched to its field ([combobox: list size and placement](combobox.md#list-size-and-placement)).

**How**
- [moderate] Item height follows the trigger's size. Carbon: "the height of each item in the menu reflects the same size of the trigger button being used", 24, 32, 40 or 48px ([Carbon menu buttons usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu-buttons/usage.mdx)); Atlassian sets the density with `spacing`, `cozy` or `compact` ([Atlassian dropdown menu examples](https://atlassian.design/components/dropdown-menu/examples)).
- [moderate] Long labels are avoided before they are cut. Atlassian: "Avoid truncated labels where possible" ([Atlassian dropdown menu usage](https://atlassian.design/components/dropdown-menu/usage)); Carbon truncates past its maximum and shows the full text in a browser `title` tooltip ([Carbon menu usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/usage.mdx)).

**Cases**
- A menu under a wide `Export all invoices` button is narrower than the button, where the project matches menus to their trigger → the trigger's width, as Carbon's menu extends to match ([Carbon menu buttons usage](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu-buttons/usage.mdx)).
- One 60-character item stretches the menu across the page → a maximum width; shorten the label.

**Accessibility**
- [required] Text that does not fit wraps or reaches the person some other way at 320 CSS pixels (WCAG 1.4.10); a `title` tooltip alone never shows on touch.

**Build**
- [moderate] The minimum and maximum sit on the menu as `min-inline-size` and `max-inline-size`, and its items take the trigger's size (Carbon, Atlassian, as above); where the menu sits is [popover: *Placement*](popover.md#placement).

**Check**
- *Script:* could measure each open menu's width against the project's minimum and maximum.
- *Judgement:* is any label cut where a shorter one would fit?

**Sources:** the width ranges as linked per system (moved from popover's *Placement*); Carbon and Atlassian docs as linked.

## In Figma

**Layers**
- [strong] Kits draw the menu and its item apart, the item a set of its own placed in the menu. Carbon's `Menu` gathers its `_Menu list item` instances ([Carbon Menu.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Menu/Menu.figma.ts)); Primer's `ActionMenu` holds a trigger and an `ActionMenu/Content` of `ActionList` items ([Primer ActionMenu.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionMenu/ActionMenu.figma.tsx), [Primer ActionList.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.figma.tsx)); Radix and React Aria split the same parts in code (*Alignment with code*).
- [required] The menu holds its items in a slot, so a designer adds, removes and reorders them without detaching (figma-standard rule 38).
- [required] The item is auto layout with its leading icon, label, and trailing shortcut or caret as named layers (figma-standard rules 10 and 33).

**Properties**
- [required] The item's label is a text property (figma-standard rules 21 and 37). Carbon's kit names it `Option text`; Primer's fills `label and description` (sources above).
- [required] An optional part's boolean sits above what fills it (figma-standard rule 5). Carbon's item has `Divider` and `Shortcuts or Trigger ` booleans (the last with a trailing space); Primer's has `leadingVisual` and `trailingVisual` instances ([Carbon MenuItem.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Menu/MenuItem.figma.ts), Primer ActionList.figma.tsx).
- [required] The open menu on its trigger is an `Open` boolean, on the trigger's set ([button: *In Figma*](button.md#in-figma); figma-standard rule 57).

**Variants and states**
- [required] A checkable item's `Selected` is a True/False variant (figma-standard rules 1 and 21). Carbon's item has a `Selected` boolean, Primer's `selected?` (sources above).
- [required] `Disabled` is its own False/True axis before `State` (figma-standard rule 1); figma-standard rule 1 departs from Carbon's kit, which folds it into `State` (Carbon MenuItem.figma.ts).
- [contested] **Danger: a state value or its own axis.** Carbon's item puts `Danger hover` and `Danger hover + Focus` in `State` (Carbon MenuItem.figma.ts); Carbon's code has `kind="danger"` and Primer's `variant="danger"`, a prop apart from state ([Carbon MenuItem source](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Menu/MenuItem.tsx), [Primer ActionList types](https://github.com/primer/react/blob/main/packages/react/src/ActionList/shared.ts)); figma-standard rule 56 departs: it takes the shape that mirrors the code, an axis for the prop.
- [moderate] `Size` sits on the menu where the code has sizes (figma-standard rule 6): Carbon's `Menu` runs `Large` to `Extra small` (Carbon Menu.figma.ts), Primer's item `size` (Primer ActionList.figma.tsx).

**Tokens**
- [required] Each item state binds its own state's tokens, the danger item its own danger ones (figma-standard rule 48).
- [required] The menu's surface, padding and item height are bound, so code reads the same numbers (figma-standard rule 29).

**Check**
- *Script*: figma-components-audit runs the rules cited above on the menu and item sets.
- *Judgement*: can a designer draw a menu with a group label, a separator, a checked item and a danger item last, from the set alone?

**Sources.** Carbon's `Menu` and `MenuItem` and Primer's `ActionMenu` and `ActionList` Code Connect files, as linked. The Material 3 and Atlassian kits were not opened for a menu part, and no kit was read in Figma for bindings.

## Alignment with code

**Structure**
- [strong] Code splits trigger, menu, item, checkable item, group and separator. Radix: `Trigger`, `Content`, `Item`, `CheckboxItem`, `RadioItem`, `Group`, `Label`, `Separator`, `Sub` ([Radix DropdownMenu docs source](https://raw.githubusercontent.com/radix-ui/website/main/data/primitives/docs/components/dropdown-menu.mdx)). React Aria: `MenuTrigger`, `Menu`, `MenuItem`, `MenuSection`, `Separator`, `SubmenuTrigger` ([React Aria Menu](https://react-aria.adobe.com/Menu)). Atlassian: `DropdownMenu`, `DropdownItem`, `DropdownItemCheckbox`, `DropdownItemRadio`, `DropdownItemGroup` ([Atlassian dropdown menu examples](https://atlassian.design/components/dropdown-menu/examples)).
- [moderate] Carbon's one Figma item maps to several code components: `Selected` picks `MenuItemSelectable` over `MenuItem`, and `Divider` adds a `MenuItemDivider` before it ([Carbon MenuItem.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Menu/MenuItem.figma.ts)).

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10):

  | Figma | Code |
  |---|---|
  | Label text | the item's content; React Aria `textValue` for type-ahead |
  | `Selected=True` | `aria-checked="true"` on a checkbox or radio item |
  | `Disabled=True` | `aria-disabled="true"`, the item kept in order |
  | Danger axis | Carbon `kind="danger"`, Primer `variant="danger"` |
  | Divider boolean | a `role="separator"` element before the item |
  | Shortcut boolean | Carbon `shortcut`, a hint only |
  | `Size` on the menu | `size` |
  | `Open` on the trigger | `aria-expanded` on the trigger, the menu shown |
  | `State=Hover`, `Focus` | `:hover`, `:focus-visible` |

**States**
- [required] The browser sets hover and focus; the script sets checked, disabled and open, which a custom item has no native form of (WCAG 4.1.2).

**Differences**
- [required] Disabled and danger are axes of their own where Carbon folds both into `State` (figma-standard rules 1 and 56).
- [weak] Carbon's `Shortcuts or Trigger ` property ends in a space, so a script reading it by name must match the space (Carbon MenuItem.figma.ts).

**Check**
- *Script*: the component contract lists the menu and item sets beside the code's parts and props (design-code-parity).
- *Judgement*: does the stylesheet read checked, disabled and danger from the attributes the item sets?

**Sources.** Radix, React Aria, Atlassian and Carbon docs, source and Code Connect files as linked; figma-standard rules 1 and 56.

## In code

**Element**
- [required] HTML's `menu` element is a list, not a menu widget: browsers treat it as "treated by browsers (and exposed through the accessibility tree) as no different than" a `ul` ([MDN `menu`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/menu)); the widget is `role="menu"` (WCAG 4.1.2).
- [required] A `menuitem` sits in a `menu`, a `menubar` or a `group` inside one ([WAI-ARIA 1.2 menuitem](https://www.w3.org/TR/wai-aria-1.2/#menuitem)).
- [strong] The list is a `ul` given `role="menu"`, its `li`s the items, or wrappers with `role="none"`: Carbon renders `ul role="menu"` with `li role="menuitem"`, and its groups as `li role="none"` around a `ul role="group"` ([Carbon menu accessibility](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/menu/accessibility.mdx), [Carbon MenuItem source](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Menu/MenuItem.tsx)); Primer's `ActionList` is a list too ([Primer ActionList Item source](https://github.com/primer/react/blob/main/packages/react/src/ActionList/Item.tsx)).
- [moderate] The `popover` attribute puts the menu in the top layer: Material's `positioning="popover"` uses the native Popover API ([Material Web menu](https://raw.githubusercontent.com/material-components/material-web/main/docs/components/menu.md)). A `button` with `commandfor` and `command="toggle-popover"` opens it without script; MDN marks invoker commands Baseline 2025, so code-standard rule 68 applies ([MDN Invoker Commands API](https://developer.mozilla.org/en-US/docs/Web/API/Invoker_Commands_API)).

**Props**
- [strong] Trigger: `open` with `onOpenChange` (Primer, Radix, React Aria). Item: its label, `disabled`, an action handler, and a text value for type-ahead (Radix `onSelect` and `textValue`, React Aria `onAction` and `textValue`). Checkable items: `checked` with its change handler (Radix `CheckboxItem`), or a selection mode on a section (React Aria `selectionMode`) ([Primer ActionMenu source](https://github.com/primer/react/blob/main/packages/react/src/ActionMenu/ActionMenu.tsx), [Radix DropdownMenu docs source](https://raw.githubusercontent.com/radix-ui/website/main/data/primitives/docs/components/dropdown-menu.mdx), [React Aria Menu](https://react-aria.adobe.com/Menu)).
- [moderate] Item `variant` or `kind` for danger (Carbon `kind`, Primer `variant`), and a shortcut hint (Carbon `shortcut`) (sources in *Items, groups and separators*).
- [weak] Radix's `modal` defaults to true, making outside elements inert while the menu is open ([Radix DropdownMenu docs source](https://raw.githubusercontent.com/radix-ui/website/main/data/primitives/docs/components/dropdown-menu.mdx)); it is a side of *Tab: close, or trap* (*Opening, focus and keys*).

**Check**
- *Script*: could load the menu headless, press Enter on the trigger, Down twice and Enter, and assert the third item's action ran and focus returned to the trigger.
- *Judgement*: with scripts off, does the `popover` list beneath still offer every action (code-standard rule 20)?

**Sources.** WAI-ARIA 1.2, MDN and the APG; Carbon, Primer, Radix, React Aria and Material docs and source as linked.
