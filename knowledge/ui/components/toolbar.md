# Toolbar

A toolbar is a named row (or column) of controls that takes one Tab stop, with arrow keys moving among its controls. This page owns the toolbar as a component, in design, in Figma and in code: its keyboard model, groups and dividers inside it, overflow into a menu, and disabled controls in it. What spans components stays elsewhere. When a set of actions earns a toolbar, the bulk bar and toggle groups are [actions: *Toolbars and bulk actions*](../patterns/actions.md#toolbars-and-bulk-actions). One tab stop and the roving tabindex are [accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex) and [*Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars). The "More" trigger is [button: *Split buttons and overflow menus*](button.md#split-buttons-and-overflow-menus). A single-choice row of segments is [segmented control](segmented-control.md); a chip set built as a toolbar is [chip](chip.md). Related: [button](button.md), [divider](divider.md).

```kb-facts
{
  "kind": "toolbar",
  "parts": [
    {"part": "toolbar", "element": null, "role": "toolbar", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-orientation", "aria-describedby"], "pseudo": [":focus-within"], "keys": ["Tab", "Shift+Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"], "focus": ["roving"]},
    {"part": "control", "element": "button[type=button]", "role": "button", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-pressed", "aria-disabled", "aria-describedby"], "pseudo": [":hover", ":active", ":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["roving"]},
    {"part": "radio group", "element": null, "role": "radiogroup", "name": ["aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "radio control", "element": "button[type=button]", "role": "radio", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-checked", "aria-disabled"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Space"], "focus": ["roving"]},
    {"part": "group", "element": null, "role": "group", "name": ["aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "separator", "element": "div", "role": "separator", "name": [], "aria": ["aria-orientation"], "pseudo": [], "keys": [], "focus": []},
    {"part": "overflow button", "element": "button[type=button]", "role": "button", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-haspopup=menu", "aria-expanded", "aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space", "ArrowDown"], "focus": ["roving"]}
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/", "https://www.w3.org/TR/wai-aria-1.2/#toolbar", "https://www.w3.org/TR/wai-aria-1.2/#separator", "https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/"]
}
```

## Overview

**Use when / don't use**
- [strong] Use for a set of related controls acting on one region, such as an editor's formatting row or a list's actions. When a set earns the role is [actions: *Toolbars and bulk actions*](../patterns/actions.md#toolbars-and-bulk-actions).
- [strong] One component under several names, each `role="toolbar"`: Primer `ActionBar`, Fluent `Toolbar`, React Aria `Toolbar` and Cloudscape `ButtonGroup` ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx), [Fluent useToolbar](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/components/Toolbar/useToolbar.ts), [React Aria useToolbar](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/toolbar/useToolbar.ts), [Cloudscape button group](https://raw.githubusercontent.com/cloudscape-design/components/main/src/button-group/internal.tsx)).
- [contested] **A data-table toolbar: toolbar or group.** Carbon's `TableToolbar` renders `<section role="group">`, named "data table toolbar" by default ([Carbon TableToolbar](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/DataTable/TableToolbar.tsx)). PatternFly's `Toolbar` renders a `div` with no role ([PatternFly Toolbar](https://raw.githubusercontent.com/patternfly/patternfly-react/main/packages/react-core/src/components/Toolbar/Toolbar.tsx)). Each control there is its own Tab stop. Primer, Fluent, React Aria and Cloudscape make their bars one stop, as above. This page follows the four and the APG: a row of buttons acting on the table is a `toolbar`, one stop; a bar that holds a search field stays a named `group` with its own Tab stops, as Carbon builds it, because the APG warns against controls that need the arrow keys inside a toolbar (*Keyboard and focus*, below).
- [weak] A labelled group of buttons with no arrow keys is a button group, not a toolbar. Atlassian's `ButtonGroup` takes a `label` that "Sets an accessible name for the button group wrapper" ([Atlassian button group code](https://atlassian.design/components/button/button-group/code)).

**Anatomy**
- [strong] A named container. Controls, mostly buttons and icon buttons. Optional groups with dividers between them. And a "More" button when the row overflows. Primer, Fluent and React Aria build it so ([Primer ActionBar](https://primer.style/product/components/action-bar/), [Fluent Toolbar exports](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/index.ts), [React Aria Toolbar](https://react-aria.adobe.com/Toolbar)).
- [strong] Controls may be toggles and radios as well as buttons. The APG example holds "toggle buttons, radio buttons, a menu button, a spin button, a checkbox, and a link" ([APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)). Fluent ships `ToolbarToggleButton` and `ToolbarRadioGroup`. React Aria's example nests a `ToggleButtonGroup` ([React Aria Toolbar](https://react-aria.adobe.com/Toolbar)).
- [required] Each control shows a focus ring and meets the target size (figma-standard rules 26 and 39; WCAG 2.5.8).

## Keyboard and focus

**What good looks like**
- [strong] One Tab stop. Arrows move among the controls. This is owned by [accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex). The items below are what is particular to a toolbar.

**How**
- [strong] **Entry.** Tab lands on the first enabled control the first time. The APG: "focus is set on the first control that is not disabled" ([APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)). Primer, Fluent and Cloudscape enter the same way (sources above).
- [moderate] **Return.** On coming back, focus returns to the control that last had it. The [APG](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/) makes this optional: "focus is optionally set on the control that last had focus". React Aria keeps a `lastFocused` ref and Cloudscape a `focusedIdRef` for it ([React Aria useToolbar](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/toolbar/useToolbar.ts), [Cloudscape navigable group](https://raw.githubusercontent.com/cloudscape-design/components/main/src/navigable-group/internal.tsx)).
- [contested] **Wrap, Home and End.** The APG makes all three optional. Primer binds Home and End and wraps (`focusOutBehavior: 'wrap'`). Cloudscape binds Home and End and wraps with `circleIndex`. Material Web's chip set binds Home and End and wraps ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx), [Cloudscape navigable group](https://raw.githubusercontent.com/cloudscape-design/components/main/src/navigable-group/internal.tsx), [Material Web chip set](https://raw.githubusercontent.com/material-components/material-web/main/chips/internal/chip-set.ts)). Fluent wraps (`circular: true`) ([Fluent useToolbar](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/components/Toolbar/useToolbar.ts)). React Aria's toolbar neither wraps nor binds Home and End ([React Aria useToolbar](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/toolbar/useToolbar.ts)). This page follows Primer and Cloudscape, wrapping and binding Home and End: four of the five systems wrap, three bind Home and End, and the APG allows both.
- [contested] **Up and Down in a horizontal toolbar.** The APG lets them "duplicate Left Arrow and Right Arrow" or be "reserved for operating controls, such as spin buttons" ([APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)). Fluent moves on both axes (`axis: 'both'`). Primer binds only the horizontal arrows (`FocusKeys.ArrowHorizontal`) (sources above). This page follows Primer, Left and Right only: it keeps Up and Down free for a spin button or a menu button inside, which is the use the APG reserves them for, and the rule does not change when such a control is added.
- [strong] **Right to left.** In a right-to-left page, Left and Right swap in a horizontal toolbar. React Aria reverses them (`shouldReverse`), Cloudscape maps arrows to inline start and end, and Material Web's chip set reads the direction (sources above).
- [weak] **A text field goes last.** The APG: "Avoid including controls whose operation requires the pair of arrow keys used for toolbar navigation". If unavoidable, "include only one such control and make it the last element in the toolbar" ([APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)).
- [weak] **A shortcut to the toolbar.** Where it matters, as from an editor's text area, "a documented shortcut key for moving focus from the relevant context to its corresponding toolbar is recommended" ([APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)).

**Cases**
- A formatting toolbar with a font-size spin button in the middle → Up and Down change the size, so Left and Right alone move focus. Or move the spin button to the end.
- Tab out of a toolbar, then Shift+Tab back → focus lands on the control last used, where the system keeps it, else the first enabled one.
- An Arabic interface where Right Arrow moves focus left → the arrows follow the reading direction.

**Accessibility**
- [required] 2.1.1: every control is reachable by keys, so arrows reach each one and Tab leaves the toolbar.
- [required] 2.4.3: arrow order follows the visual order, including in right-to-left layouts.
- [required] 2.4.7: the control with focus shows it. The roving item is the focused element, not the container.

**Build**
- [required] `role="toolbar"` on the container. HTML has no toolbar element (WAI-ARIA 1.2 [toolbar](https://www.w3.org/TR/wai-aria-1.2/#toolbar)). The roving handler is [accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex).
- [required] A vertical toolbar sets `aria-orientation="vertical"`. A toolbar's implicit value is horizontal (WAI-ARIA 1.2 [toolbar](https://www.w3.org/TR/wai-aria-1.2/#toolbar)). React Aria and Fluent set it from an `orientation` or `vertical` prop (sources above).
- [required] Each toolbar is named when the page has more than one: "Authors MUST supply a label on each toolbar when the application contains more than one toolbar" (WAI-ARIA 1.2 [toolbar](https://www.w3.org/TR/wai-aria-1.2/#toolbar)).
- [moderate] Name every toolbar, even a lone one: Primer's `ActionBar` types require `aria-label` or `aria-labelledby`, and the APG names its example ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx), [APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)).
- [weak] Scroll the focused control into view when the row is clipped. React Aria calls `scrollIntoViewport` on each arrow move ([React Aria useToolbar](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/toolbar/useToolbar.ts)).

**Check**
- *Script* could: press Tab into each `role="toolbar"` and assert one stop. Press the arrows and assert focus moves. Assert a vertical toolbar has `aria-orientation="vertical"`. Assert two toolbars on a page have distinct names.
- *Judgement*: does any control inside need the arrow keys itself, and is it last?

**Sources.** The APG toolbar pattern and WAI-ARIA 1.2 for the keys and roles. Primer, Fluent, React Aria, Cloudscape and Material Web source, as linked. They agree on one stop with arrows, and split on wrapping, Home and End, and the second arrow axis.

## Groups and dividers

**Use when / don't use**
- [strong] Group related controls and divide the groups. The order stays fixed. This is owned by [actions: *Toolbars and bulk actions*](../patterns/actions.md#toolbars-and-bulk-actions). Fluent: "Use dividers and white space to communicate groupings" ([Fluent toolbar usage](https://fluent2.microsoft.design/components/web/react/core/toolbar/usage)).
- [weak] Keep destructive actions apart: "If there are destructive actions or actions that can affect the status of someone's work, group them away from other options" ([Fluent toolbar usage](https://fluent2.microsoft.design/components/web/react/core/toolbar/usage)).

**How**
- [strong] A single-choice set inside a toolbar is a radio group, its controls radios. Fluent's `ToolbarRadioGroup` takes `role: 'radiogroup'` and its buttons `role: 'radio'` ([Fluent ToolbarRadioButton](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/components/ToolbarRadioButton/useToolbarRadioButton.ts)). Spectrum's `ActionGroup` in single selection becomes a `radiogroup` ([useActionGroup](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/actiongroup/useActionGroup.ts)). The APG example holds radio buttons. Inside a toolbar, arrows move focus without checking; Space (and optionally Enter) checks the focused radio ([APG radio](https://www.w3.org/WAI/ARIA/apg/patterns/radio/): *Radio group contained in a toolbar*).
- [strong] An on/off control inside a toolbar is a toggle button with `aria-pressed`. Fluent ships `ToolbarToggleButton`, Cloudscape an `icon-toggle-button` item, and Material's kit a `Selected` axis on its toolbar building blocks ([Fluent Toolbar exports](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/index.ts), [Cloudscape button group interfaces](https://raw.githubusercontent.com/cloudscape-design/components/main/src/button-group/interfaces.ts); the Material 3 kit, read 2026-12-22).
- [weak] Primer allows no selected state in its ActionBar: "Consider using a SegmentedControl when a button should have a selected state" ([Primer ActionBar guidelines](https://primer.style/product/components/action-bar/guidelines/)). A standalone single choice is [segmented control](segmented-control.md).
- [weak] All controls carry one kind of content. Primer: "All buttons in an ActionBar should have the same type of content (icon, text label, or text label with icon)" ([Primer ActionBar guidelines](https://primer.style/product/components/action-bar/guidelines/)).
- [contested] **What a group is to assistive technology.** Cloudscape renders each group as `<div role="group" aria-label>` ([Cloudscape button group](https://raw.githubusercontent.com/cloudscape-design/components/main/src/button-group/internal.tsx)). React Aria's example names a `Group` "Clipboard" ([React Aria Toolbar](https://react-aria.adobe.com/Toolbar)). Fluent's `ToolbarGroup` defaults to `role: 'presentation'` ([Fluent useToolbarGroup](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/components/ToolbarGroup/useToolbarGroup.ts)). This page follows Cloudscape and React Aria: a group drawn as a group is a named `group`, since WCAG 1.3.1 asks that structure shown visually be programmatically determinable (*Accessibility*, below).
- [contested] **What a divider is.** Fluent's `ToolbarDivider` is a `separator` turned across the toolbar's axis ([Fluent useToolbarDivider](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/components/ToolbarDivider/useToolbarDivider.ts)). Primer's `VerticalDivider` is `aria-hidden="true"` ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx)). This page follows Primer where the groups are named `group`s, as the item above has them: the group already tells a screen reader where one set ends, so an exposed separator says it twice. A toolbar with no named groups exposes Fluent's `separator`. The divider itself is [divider](divider.md#horizontal-and-vertical-dividers).

**Cases**
- Bold, italic and underline beside left, centre and right alignment → two groups and a divider. The alignment group is a radio group.
- A "Delete" icon among formatting buttons → move it to its own group at the end.
- A selected state wanted on a Primer `ActionBar` button → that bar forbids it. Use a toolbar that allows toggles, or a segmented control.

**Accessibility**
- [required] 4.1.2: a toggle exposes `aria-pressed`, a radio `aria-checked`. The label stays the same when the state changes (WAI-ARIA 1.2 [button](https://www.w3.org/TR/wai-aria-1.2/#button), [radio](https://www.w3.org/TR/wai-aria-1.2/#radio)).
- [required] 1.3.1: a group named in the toolbar is a `group` with a name, so its name is read on entry.

**Build**
- [required] A vertical separator in a horizontal toolbar states `aria-orientation="vertical"` where it is exposed (WAI-ARIA 1.2 [separator](https://www.w3.org/TR/wai-aria-1.2/#separator)).
- [weak] A toolbar nested in a toolbar becomes a group, so arrows stay with the outer one. React Aria's `useToolbar` and `useActionGroup` switch to `group` inside a `[role="toolbar"]` ([React Aria useToolbar](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/toolbar/useToolbar.ts)).

**Check**
- *Script* could: flag a `separator` in a horizontal toolbar without `aria-orientation="vertical"`. Flag a toggle whose label changes with its state.
- *Judgement*: does each group hold one kind of task, and are destructive actions apart?

**Sources.** Fluent, Primer, Cloudscape, React Aria and the APG, as linked. They agree on grouping and on toggles and radios. They split on whether groups and dividers are exposed.

## Overflow

**Use when / don't use**
- [strong] When the controls no longer fit, the rest move into a "More" menu at the end. Primer: "When the buttons don't fit in the available horizontal space, they're moved to an overflow menu" ([Primer ActionBar](https://primer.style/product/components/action-bar/)). Fluent: "use the overflow utility" ([Fluent toolbar usage](https://fluent2.microsoft.design/components/web/react/core/toolbar/usage)). Spectrum's `overflowMode="collapse"` "collapses the remaining items into a more actions menu" ([React Spectrum ActionGroup](https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html)). Material's floating toolbar uses an `OverflowLinearLayout` ([Material floating toolbar](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/FloatingToolbar.md)).
- [strong] How many hidden items earn a menu is [button: *Split buttons and overflow menus*](button.md#split-buttons-and-overflow-menus)'s.

**How**
- [contested] **Wrap or never wrap.** Fluent: "A toolbar will grow to fit its parent container but will never wrap onto a second line" ([Fluent toolbar usage](https://fluent2.microsoft.design/components/web/react/core/toolbar/usage)). Spectrum's `ActionGroup` items "wrap to form a new line when horizontal space is limited" by default ([React Spectrum ActionGroup](https://react-spectrum.adobe.com/react-spectrum/ActionGroup.html)). This page follows Fluent, one row: Primer and Material overflow rather than wrap too (*Use when*, above), and a second row moves the content below it as the bar narrows (design-standard rule 2).
- [moderate] An item moved into the menu shows a text label, not just its icon. Fluent: "Use a text label along with the toolbar item icon in the overflow menu" ([Fluent toolbar usage](https://fluent2.microsoft.design/components/web/react/core/toolbar/usage)). Material sets `app:layout_overflowText` for each hidden child ([Material floating toolbar](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/FloatingToolbar.md)).
- [weak] Groups survive the move: "Dividers from the ActionBar are preserved in the overflow menu" ([Primer ActionBar](https://primer.style/product/components/action-bar/)).
- [contested] **How many stay inline.** PatternFly: "Avoid having more than 3 actions fully displayed within a toolbar" ([PatternFly overflow menu](https://raw.githubusercontent.com/patternfly/patternfly-org/main/packages/documentation-site/patternfly-docs/content/components/overflow-menu/overflow-menu.md)). Carbon's table toolbar allows up to five ([actions: *Toolbars and bulk actions*](../patterns/actions.md#toolbars-and-bulk-actions)). Primer, Fluent and Spectrum keep as many as fit (sources above). This page follows Primer, Fluent and Spectrum, as many as fit: three systems against two caps, and both caps come from toolbars over a table or a list.
- [weak] The trigger is named for what it holds. Primer sets `aria-label="More items"` ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx)).

**Cases**
- A toolbar wraps to two rows on a narrow screen and pushes the editor down → keep one row. Overflow the rest into "More".
- A bold icon moved into "More" appears as a bare glyph → give the menu item its text label.
- Two actions hidden behind "More" → show them inline.

**Accessibility**
- [required] 1.4.10: at 320 CSS pixels the toolbar reflows without horizontal scrolling of the page. Overflow into a menu is one way.
- [required] 4.1.2: the trigger is a menu button with `aria-haspopup` and `aria-expanded` ([button: *Split buttons and overflow menus*](button.md#split-buttons-and-overflow-menus)).

**Build**
- [required] The trigger is a control of the toolbar: it takes part in the roving tabindex like the rest ([accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars)).
- [moderate] Overflow into "More" keeps the bar's order, and which items overflow is decided by a container query on the toolbar, not the viewport ([responsive: *Container queries*](../../code/responsive.md#container-queries)).

**Check**
- *Script* could: narrow the container and assert the toolbar keeps one row, the trigger appears, and each moved item has a text name.
- *Judgement*: are the items that overflow first the least used?

**Sources.** Primer, Fluent, Spectrum, Material and PatternFly, as linked. They agree on a "More" menu. They split on wrapping and on how many stay inline.

## Disabled controls in a toolbar

**Use when / don't use**
- [weak] Avoid disabling where possible. Atlassian: "Avoid disabled buttons wherever possible. Never put tooltips on disabled buttons" ([Atlassian button group usage](https://atlassian.design/components/button/button-group/usage)). When a button is disabled at all is [button: *Disabled buttons*](button.md#disabled-buttons).

**How**
- [contested] **Skipped or reachable.** The APG: "Typically, disabled elements are not focusable when navigating with a keyboard", unless discoverability is crucial ([APG toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)). Material Web's chip set skips a disabled chip unless `alwaysFocusable` is set ([Material Web chip set](https://raw.githubusercontent.com/material-components/material-web/main/chips/internal/chip-set.ts)). Cloudscape's button "becomes focusable" only with a `disabledReason` ([Cloudscape button group interfaces](https://raw.githubusercontent.com/cloudscape-design/components/main/src/button-group/interfaces.ts)). Primer's disabled ActionBar buttons "will remain focusable, and have `aria-disabled` applied" ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx)). This page follows Primer and Cloudscape where the control has a reason to give: it stays focusable with `aria-disabled`, so the arrows reach it and the reason is heard, as [accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars) has unavailable items keep their place. A control with no reason to give is skipped, as the APG and Material Web do.
- [strong] A disabled control keeps its place. The toolbar does not change shape (design-standard rule 5; Primer, Cloudscape and Material Web keep the item rendered, as above).

**Cases**
- "Paste" disabled with an empty clipboard and skipped by the arrows → a screen-reader user never learns it exists. Where it matters, keep it focusable with `aria-disabled` and a reason.
- A disabled control removed from the row → the others shift. Keep it in place.

**Accessibility**
- [required] 4.1.2: a disabled control that stays focusable says so with `aria-disabled="true"` (code-standard rules 9 and 62).

**Build**
- [required] A focusable disabled control uses `aria-disabled`, not `disabled`, which drops it from focus (code-standard rules 9 and 62; [HTML disabled](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#concept-fe-disabled)).
- [required] The roving handler skips what `disabled` removes and keeps what `aria-disabled` marks, so the two agree ([accessibility: *Composite widgets and roving tabindex*](../../code/accessibility.md#composite-widgets-and-roving-tabindex)).

**Check**
- *Script* could: arrow through a toolbar with a disabled control and assert it is either skipped or announced as dimmed, matching the project's choice.
- *Judgement*: would a user miss the disabled control if the arrows skipped it?

**Sources.** The APG, Material Web, Cloudscape, Primer and Atlassian, as linked. They agree a disabled control keeps its place. They split on whether arrows reach it.

## In Figma

**Layers**
- [required] The container is auto layout and hugs or fills, so an added control grows it (figma-standard rule 33).
- [required] Layers are named for their role in the code's words, the same in every variant (figma-standard rule 10).
- [strong] The kits that draw a toolbar build it from button instances, with dividers between groups. Fluent's `Toolbar` nests subtle icon-only `Button` instances, `Dropdown` instances and `Divider` frames in `Start-content` and `End-content`. PatternFly's nests `Toolbar` and `Filter labels` frames. Carbon's `Data table toolbar item` nests a `Search` instance and `Button` instances (the Fluent 2, PatternFly and Carbon kits, read 2026-12-22).

**Properties**
- [contested] **How the contents are set.** Material 3 uses slot properties, `Content (standard)` and `Content (vibrant)`. PatternFly shows regions by booleans: `Bulk Selector`, `Search filter`, `Filter group`, `Button group`, `Icon button group`, `Overflow menu`, `Vertical divider`, `Pagination`. Fluent's booleans are `End content` and `End search`. Cloudscape's `Button group` holds nine fixed `Button group button` instances (the Material 3, PatternFly, Fluent 2 and Cloudscape kits, read 2026-12-22). This page follows Material 3's slot: a toolbar's controls are children in code, so a slot mirrors the code's shape (figma-standard rule 56), and fixed instances or region booleans cap what the set can hold.

**Variants and states**
- [moderate] A `Size` axis with three values: Fluent `Small`, `Medium`, `Large` at 32, 40 and 48 px tall. Carbon's toolbar item `Extra small`, `Small`, `Large` at 24, 32 and 48 px (the Fluent 2 and Carbon kits, read 2026-12-22).
- [moderate] A placement axis, docked or floating: Fluent's `Type` is `Static` or `Contextual (floating)`. Material 3's `Configuration` is `Docked` or `Floating` (the Fluent 2 and Material 3 kits, read 2026-12-22).
- [weak] An `Orientation` axis, `Horizontal` or `Vertical`, in Material 3's `Toolbar` (the Material 3 kit, read 2026-12-22).
- [required] The toolbar takes no hover, press or focus frame of its own: focus is on a control, so each control's set draws those states (figma-standard rule 51).
- [weak] Some kits have no toolbar set. Primer's kit has no `ActionBar`. Its `ButtonGroup` joins buttons. Atlassian's `Button group` swaps two or three buttons. Codex and USWDS draw a button group (the Primer, Atlassian, Codex and USWDS kits, read 2026-12-22).

**Tokens**
- [strong] The container's fill is bound to a surface token: Fluent `Neutral/Background/1/Rest`, Material 3 `Schemes/Surface Container`, PatternFly `global/background/color/primary/default` (the Fluent 2, Material 3 and PatternFly kits, read 2026-12-22).
- [weak] Fluent also binds the radius (`Corner-radius/Modal/Medium`), padding and stroke. Cloudscape binds the gap to `xs` (the Fluent 2 and Cloudscape kits, read 2026-12-22).
- [required] State tokens on the controls follow figma-standard rule 48.

**Check**
- *Script*: figma-components-audit runs the rules cited above on the set. The snapshot's contract lists every axis and property for the parity report.
- *Judgement*: does the set draw every arrangement the code allows, groups, dividers and the overflow trigger included?

**Sources.** The Fluent 2, Material 3, PatternFly, Carbon, Cloudscape, Primer, Atlassian, Codex and USWDS kits, read 2026-12-22. Elastic's kit has no page named for a toolbar. Kits split on how contents are set. That item is contested.

## Alignment with code

**Structure**
- [moderate] Figma mirrors the code's parts: a toolbar set holding instances of the button, toggle and menu-button sets, as Fluent's code ships `ToolbarButton`, `ToolbarToggleButton`, `ToolbarRadioGroup`, `ToolbarGroup` and `ToolbarDivider` ([Fluent Toolbar exports](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/index.ts)). Primer ships `ActionBar.IconButton`, `ActionBar.Button`, `ActionBar.Group` and `ActionBar.Menu` ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx)).

**Mapping**
- [required] The mapping, recorded once (code-standard rule 9; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Size` | `size` (Fluent, Primer, Carbon) |
  | `Orientation=Vertical` | `aria-orientation="vertical"` (React Aria `orientation`, Fluent `vertical`) |
  | divider frame | the toolbar's divider part |
  | overflow trigger | the "More" menu button, shown by width |
  | a control's `State` | the control's own states, not the toolbar's |

**States**
- [required] Hover, press and focus belong to each control and are set by the browser as `:hover`, `:active` and `:focus-visible` ([Selectors 4](https://www.w3.org/TR/selectors-4/#useraction-pseudos)). The toolbar itself has only `:focus-within`.
- [required] Which items overflow is decided at run time by width. Figma draws the trigger, not each overflow state (code-standard rule 9).

**Differences**
- [weak] Fluent's kit has `Type=Contextual (floating)`. Fluent's `Toolbar` props have no floating option, so it maps to placement in the layout ([Fluent Toolbar exports](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/index.ts); the Fluent 2 kit, read 2026-12-22).
- [weak] Carbon's kit calls its row `Data table toolbar item`. Its code renders `role="group"`, not a toolbar ([Carbon TableToolbar](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/DataTable/TableToolbar.tsx); the Carbon kit, read 2026-12-22).

**Check**
- *Script*: the component contract lists every Figma axis and property and the code's props. A row with no partner and no line under *Differences* is a finding (design-code-parity).
- *Judgement*: could a developer build every frame from the code's parts alone?

**Sources.** Fluent, Primer, React Aria and Carbon source, Selectors 4, and the kits named above.

## In code

**Element**
- [required] A `div` (or `section`) with `role="toolbar"` and a name, since HTML has no toolbar element (WAI-ARIA 1.2 [toolbar](https://www.w3.org/TR/wai-aria-1.2/#toolbar); code-standard rule 8).
- [required] Each control is a native `button` with `type="button"`. A link only when it navigates (code-standard rule 8; [html-semantics](../../code/html-semantics.md)).
- [required] Without script, the controls stay reachable as plain Tab stops. The roving tabindex is added by script (code-standard rule 20).

**Props**
- [strong] Libraries expose a name, an orientation and a size. Primer requires `aria-label` or `aria-labelledby` and takes `size` and `gap`. Fluent takes `size`, `vertical` and `checkedValues`. React Aria takes `orientation`. Carbon's `TableToolbar` takes `size` ([Primer ActionBar source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/ActionBar/ActionBar.tsx), [Fluent Toolbar exports](https://raw.githubusercontent.com/microsoft/fluentui/master/packages/react-components/react-toolbar/library/src/index.ts), [React Aria Toolbar](https://react-aria.adobe.com/Toolbar), [Carbon TableToolbar](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/DataTable/TableToolbar.tsx)).
- [moderate] Overflow is built in or a separate utility: Primer's `ActionBar` and Spectrum's `overflowMode` collapse on their own. Fluent points to its overflow utility (sources above).

**Check**
- *Script* could: assert each `role="toolbar"` has a name and three or more controls, one `tabindex="0"` among them, and native buttons.
- *Judgement*: is each control in the toolbar acting on the region the toolbar names?

**Sources.** WAI-ARIA 1.2, the HTML standard, and Primer, Fluent, React Aria and Carbon source, as linked.
