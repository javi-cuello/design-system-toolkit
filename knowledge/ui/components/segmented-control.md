# Segmented control

A segmented control is a row of joined buttons that picks one of two to four short choices which apply at once: a view, a filter, a sort. This page owns it as a component, in design, in Figma and in code. Which control fits a choice stays in [`../patterns/selection.md`](../patterns/selection.md#choosing-the-control) and [interaction: choosing a control for a choice](../design/interaction.md#choosing-a-control-for-a-choice); a single-choice chip that applies at once is built as this component, and one saved with a form as radios ([chips](../patterns/chips.md)). Related: [radio](radio.md), [tabs](tabs.md), [button](button.md), [chip](chip.md).

```kb-facts
{
  "kind": "segmented-control",
  "parts": [
    {"part": "group", "element": null, "role": "group", "name": ["aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "segment", "element": "button[type=button]", "role": "button", "name": ["content", "aria-labelledby", "aria-label"], "aria": ["aria-pressed", "aria-disabled", "aria-describedby"], "pseudo": [":hover", ":active", ":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"]},
    {"part": "radio group", "element": "fieldset", "role": "radiogroup", "name": ["legend", "aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": ["roving"]},
    {"part": "radio segment", "element": "input[type=radio]", "role": "radio", "name": ["label"], "aria": ["aria-describedby"], "pseudo": [":checked", ":hover", ":focus-visible", ":disabled"], "keys": ["Tab", "Shift+Tab", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"], "focus": ["roving"]}
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/button/", "https://www.w3.org/TR/wai-aria-1.2/", "https://www.w3.org/TR/html-aam-1.0/", "https://www.w3.org/WAI/ARIA/apg/patterns/radio/"]
}
```

## Overview

**Use when / don't use**
- [required] Short choices that apply at once, within design-standard rule 4's count; when it gives way to radios, a menu or tabs is [*Segmented control*](#segmented-control).
- [strong] One component, a single-select group of toggle buttons, under whatever name: Primer `SegmentedControl` ([source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.tsx)), MUI `ToggleButtonGroup` with `exclusive` ([types](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/ToggleButtonGroup/ToggleButtonGroup.d.ts)), React Aria `ToggleButtonGroup` with `selectionMode="single"` ([docs](https://react-aria.adobe.com/ToggleButtonGroup)), Radix `ToggleGroup` with `type="single"` ([source](https://raw.githubusercontent.com/radix-ui/primitives/main/packages/react/toggle-group/src/toggle-group.tsx)).

- [contested] **One choice, or several.** One only: Primer, "Selections are mutually exclusive" ([Primer segmented control](https://raw.githubusercontent.com/primer/design/main/content/components/segmented-control.mdx)); Carbon, "Only one content tab can be selected at a time" ([Carbon content switcher](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/content-switcher/usage.mdx)); Spectrum's SegmentedControl, "A mutually exclusive group of buttons used for view switching" ([React Spectrum S2 SegmentedControl](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/dev/s2-docs/pages/s2/SegmentedControl.mdx)). Either: Apple, "a single choice from among a set of options, or in macOS, either a single choice or multiple choices" ([Apple segmented controls](https://developer.apple.com/tutorials/data/design/human-interface-guidelines/segmented-controls.json)); Material's segmented buttons, single or multi-select ([Android segmented button](https://developer.android.com/develop/ui/compose/components/segmented-button)), now "being deprecated in the Material 3 expressive update" for the connected button group ([MDC toggle button group](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/ToggleButtonGroup.md)). Where several may hold, MUI and Spectrum call it a toggle-button group in multiple mode ([MUI toggle button](https://raw.githubusercontent.com/mui/material-ui/master/docs/data/material/components/toggle-button/toggle-button.md); [React Spectrum S2 ToggleButtonGroup](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/dev/s2-docs/pages/s2/ToggleButtonGroup.mdx)); design-standard rule 4 and this page take the single-choice control.

**Anatomy**
- [strong] A named group holding the segments, each a button with a short label; Primer, MUI, React Aria and Radix build it this way.
- [weak] A segment may lead with an icon and carry a count: Primer's `SegmentedControl.Button` takes `leadingVisual` and `count`, and an icon-only segment is its own `SegmentedControl.IconButton` whose `aria-label` is required in its types ([source](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControlIconButton.tsx)).
- [required] Each segment shows a focus ring and meets the target size (figma-standard rules 26 and 39; WCAG 2.5.8).

## Segmented control

**Use when / don't use**
- [required] Use for a facet of short choices that apply at once, a view, a filter, a sort, within design-standard rule 4's count.
- [moderate] Don't use inside a form that saves with a button; radios carry that promise. Primer: a segmented control applies a selection at once, "except radio group selections need to be explicitly saved via form submission" ([Primer segmented control](https://github.com/primer/design/blob/main/content/components/segmented-control.mdx)); Carbon's content switcher "should not be used as a binary input control" ([Carbon content switcher](https://carbondesignsystem.com/components/content-switcher/usage/)); React Spectrum's SegmentedControl is "used for view switching" ([React Spectrum S2 SegmentedControl](https://github.com/adobe/react-spectrum/blob/main/packages/dev/s2-docs/pages/s2/SegmentedControl.mdx)).
- [required] Past design-standard rule 4's count, a menu (design-standard rules 4 and 11).
- [weak] Don't use as navigation between pages; that is tabs or links (`navigation.md`).

**How**
- [weak] One choice is always selected; a filter control has a segment that shows everything ([Primer](https://primer.style/product/components/segmented-control/guidelines/)). The selection applies on click.
- [weak] Labels short and of similar length; icons only with a text name for assistive tech ([Primer](https://primer.style/product/components/segmented-control/guidelines/): "must have a text label, even if the label is only accessible to screen readers").
- [weak] On a small screen, a control that no longer fits becomes a menu ([Primer](https://primer.style/product/components/segmented-control/guidelines/)); it never wraps.
- [required] The control keeps its size when its selection changes (design-standard rule 2).
- [weak] **States:** selected and unselected, each with hover, focus, disabled.

**Cases**
- Five sort orders as segments → a menu; Primer would allow five, design-standard rule 4 does not.
- Light, Dark, System for a preview → segmented; three choices applying at once.
- A segmented control in a settings form with Save → radios; segments promise immediacy. Radios drawn as a joined row are radios, weighed in [radio](radio.md#radio-buttons).
- A segment for a filter value with no matching rows → disabled in place (design-standard rule 5).

**Accessibility**
- [required] 1.3.1 and 4.1.2: a group of `button`s with `aria-pressed`, or a radio group; one tab stop with arrows inside if a radio group. 3.2.2 for what a selection changes.
- [required] Implementation: code-standard rule 8, code-standard rule 9 (selected is an attribute of the native control), code-standard rule 15 (a count is a description). In Figma: figma-standard rule 31 (selected draws differently from rest), WCAG 1.4.1 (by more than colour), figma-standard rules 26 and 32.

**Build**
- [required] Built as buttons, it is a `role="group"` with a name, holding `<button type="button" aria-pressed>`s; selected is styled from `[aria-pressed="true"]` (code-standard rule 9). Radios in a `fieldset` styled as segments submit with a GET form without script, which pressed buttons do not ([filtering: facet controls](../patterns/filtering.md#facet-controls)); which a project builds is the contested item under *In code* (*Element*).
  ```html
  <div role="group" aria-label="View">
    <button type="button" aria-pressed="true">Table</button>
    <button type="button" aria-pressed="false">Cards</button></div>
  ```
- [moderate] One handler sets `aria-pressed` on every segment and changes the view, so exactly one is pressed ([accessibility: composite widgets and roving tabindex](../../code/accessibility.md#composite-widgets-and-roving-tabindex)).
- [weak] The choice lives in the address, so the no-script version is links or a GET form ([javascript: state in the address and history](../../code/javascript.md#state-in-the-address-and-history)).
- [required] An icon-only segment and a count follow code-standard rules 18 and 15.

**Check**
- *Script:* tools/ui-check/check.mjs: design-standard rule 4 (more than four segments). It could also check that exactly one segment is pressed.
- *Judgement:* Does this apply at once, or is it a form value?

**Sources:** Primer, Carbon, Spectrum, Apple and Material as linked. Counts differ: Apple "no more than about five segments on iPhone" ([Apple segmented controls](https://developer.apple.com/tutorials/data/design/human-interface-guidelines/segmented-controls.json)), Primer "2–5 choices with text labels, or up to 6 icon-only segments" ([Primer segmented control](https://raw.githubusercontent.com/primer/design/main/content/components/segmented-control.mdx)), Material's segmented buttons 2 to 5 ([Android segmented button](https://developer.android.com/develop/ui/compose/components/segmented-button)); design-standard rule 4 takes four. The count and its sources are in [interaction: choosing a control for a choice](../design/interaction.md#choosing-a-control-for-a-choice).

## In Figma

**Layers**
- [required] Auto layout throughout; each segment hugs its label and the control hugs or fills, so a longer label grows the control rather than clipping (figma-standard rule 33).
- [required] The segments sit in a slot, `Segments slot`, because each carries its own label and has variants: a label typed into a nested instance is lost when that instance changes variant (figma-standard rules 21 and 38). Filling a slot makes the segment a public part, `Segmented control segment`, with no `_` (figma-standard rules 8 and 9).
- [contested] **How kits hold the segments.** No kit read uses a slot. Material (`Segments`, 2 to 5) and Primer (2 to 6) set the count by a variant axis; Carbon and PatternFly place seven fixed segment instances, and Cloudscape hides its middle one behind `Show middle` (the Material 3, Primer, Carbon, PatternFly and Cloudscape kits, read 2026-12-22). figma-standard rule 38 departs: the segments go in a slot.
- [required] Inside a segment the layers are named for their role, the same in every variant: `Label`, `Icon`, `Count` (figma-standard rule 10).

**Properties**
- [required] The control exposes `Size` and its `Segments slot`; the segment exposes `Label` as a text property, `Show icon` directly above the `Icon` swap, and `Show count` directly above `Count` (figma-standard rules 5, 21 and 37).
- [required] An icon-only segment's name: figma-standard rule 40. Primer's and Carbon's kits draw it as a component of its own, as their code has it; MUI's and Radix's code has one item for both ([Alignment with code](#alignment-with-code)).
- [contested] Other kits keep icon-only in the one segment: Material as a `Configuration` value (`Icon only`), Cloudscape and PatternFly as `Show text` and `Has text` booleans (the kits named, read 2026-12-22).

**Variants and states**
- [required] The segment's axes run `Size → Selected → Disabled → State`, `Selected` a True/False variant with False first (figma-standard rules 1 to 4).
- [required] Selected draws differently from unselected by more than colour (WCAG 1.4.1); each state follows figma-standard rule 31.
- [strong] Selected lives on each segment and the designer picks one; the control cannot enforce that only one is on. Every kit read draws it on the segment: Carbon, Cloudscape, Material, Primer and PatternFly (the kits named, read 2026-12-22; [SegmentedControl.figma.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.figma.tsx)). Code enforces it: the group holds the value.
- [contested] **Where kits put Selected.** Carbon and Material draw a `Selected` False/True axis; Cloudscape (`State=Selected`), Primer (`state=selected`) and PatternFly (`State=Selected`) put it on the state axis (the kits named, read 2026-12-22). figma-standard rule 1 takes the axis.
- [contested] Carbon, Cloudscape, Material and PatternFly draw Disabled as a `State` value on the segment, and Carbon also a `Disabled` axis on the control; Primer's kit draws no disabled segment (the kits named, read 2026-12-22). figma-standard rule 1 departs: `Disabled` is its own axis.
- [strong] **The end segments are drawn apart.** Carbon (`Position` Left, Middle, Right), PatternFly (`Position`) and Cloudscape (Left, Middle and Right sets) draw the outer corners by position; Material draws start, middle and end sets. Primer alone draws one segment set for every position (the kits named, read 2026-12-22). Position words follow figma-standard rule 21.
- [contested] **Size's name and values.** Primer's kit draws `size` with `medium` and `small`, mapped one to one to its code's `size` ([SegmentedControl.figma.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.figma.tsx)); Carbon's kit draws `Size` with `Large`, `Medium` and `Small`, which its Code Connect translates to `lg`, `md` and `sm` ([ContentSwitcher.figma.ts](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/code-connect/ContentSwitcher/ContentSwitcher.figma.ts)). PatternFly draws `Size` Default and Compact (the PatternFly kit, read 2026-12-22). Material draws a `Density` axis, 0 to -3 (the Material 3 kit, read 2026-12-22). figma-standard rules 6 and 56 depart from kits that name it otherwise: `Size` per figma-standard rule 6, or a library used as shipped keeps its own prop (figma-standard rule 56).

**Tokens**
- [required] figma-standard rules 24, 28 and 29 apply to every segment part.
- [required] figma-standard rule 48 holds for Selected=True and False alike.
- [required] Label contrast holds in every mode, selected and not (figma-standard rule 32); the selected segment's boundary against its neighbours meets WCAG 1.4.11.
- [required] Component tokens, where the project has them, are named `Component/Segmented control/<Element>/<property>…` and alias semantic ones (figma-standard rule 49).
- [contested] Primer (`controlTrack/bgColor/rest`, `controlKnob/bgColor/rest`) and Cloudscape (`background/segment/default`, `border/segment/default`) bind component tokens; PatternFly binds global ones (`global/spacer/md`) (the kits named, read 2026-12-22).

**Check**
- *Script*: figma-components-audit runs the rules cited above on the segment set; the snapshot's contract lists the axes, so a `Selected` with no code counterpart shows in the parity report.
- *Judgement*: can a designer draw every segment count from two to four, at every size, without detaching?

**Sources.** The Carbon (Content switcher), Cloudscape, Material 3 (Segmented button), Primer and PatternFly (Toggle group) kits, read 2026-12-22, for the segments, their axes and bindings. Primer's segmented control source for the parts and the icon-only name; MUI, React Aria and Radix for the shape of the group; figma-standard rule 38 for where Selected lives.

## Alignment with code

**Structure**
- [strong] Code splits the control into a group and its segments, never one component holding the labels as props: Primer's `SegmentedControl` with `SegmentedControl.Button` and `SegmentedControl.IconButton` ([SegmentedControl.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.tsx)), MUI's `ToggleButtonGroup` with `ToggleButton` ([ToggleButtonGroup.js](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/ToggleButtonGroup/ToggleButtonGroup.js)), Radix's `ToggleGroup` root with its items ([toggle-group.tsx](https://raw.githubusercontent.com/radix-ui/primitives/main/packages/react/toggle-group/src/toggle-group.tsx)), Carbon's `ContentSwitcher` with `Switch` and `IconSwitch` ([ContentSwitcher.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/ContentSwitcher/ContentSwitcher.tsx)). The Figma build mirrors it: a control holding a slot of segment instances ([*In Figma*](#in-figma), Layers).
- [moderate] Two kits connect a Figma component to each code part: Primer's Code Connect maps three Figma components to `SegmentedControl`, `SegmentedControl.Button` and `SegmentedControl.IconButton` ([SegmentedControl.figma.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.figma.tsx)), and Carbon's maps its control to `ContentSwitcher` and its text and icon items to `Switch` and `IconSwitch` ([ContentSwitcher.figma.ts](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/code-connect/ContentSwitcher/ContentSwitcher.figma.ts)).
- [moderate] The icon-only segment is split in Figma where code splits it. Primer and Carbon make it a component of its own in code (`SegmentedControl.IconButton`, `IconSwitch`) and their kits mirror that with a Figma component each, mapped in the Code Connect files above, so its name can be required. MUI's `ToggleButton` and Radix's toggle-group item take an icon or text as children, so a set split the same way has nothing to mirror there (figma-standard rule 51: a kit draws what its code renders).

**Mapping**
- [required] The mapping, under code-standard rules 9 and 10 ([figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | Size axis | `size`; `Size` with t-shirt values where the project writes the code (figma-standard rules 6 and 56) ([In Figma](#in-figma)) |
  | `Selected=True` on a segment | the group's value; the segment gets `aria-pressed="true"` (Primer's `selected`), or `checked` in a radio build, where the property's name follows the [radio](radio.md#in-figma)'s contested item |
  | `State=Rest` | nothing |
  | `State=Hover`, `Press` | `:hover`, `:active`, set by the browser |
  | `State=Focus` | `:focus-visible` |
  | `Disabled=True` | `disabled`, or `aria-disabled="true"` |
  | `Label`, `Icon`, `Count` | children, leading icon, count as a description (code-standard rule 15) |
  | `Segments slot` | the segments, children of the group |
- [moderate] Selected is one value held by the group, not a flag set on each segment: MUI's `value` and React Aria's `selectedKeys` both work this way, so two selected segments, which Figma allows, cannot happen in code.

**States**
- [required] Rest, Hover, Press and Focus belong to each segment's native `button` (code-standard rule 9); no prop sets them, so each needs its frame.
- [strong] Selected is set by code, in an attribute that differs by library: `aria-pressed` on Primer's and MUI's buttons ([SegmentedControlButton.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControlButton.tsx), [ToggleButton.js](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/ToggleButton/ToggleButton.js)), `aria-checked` on `role="radio"` in React Aria and Radix ([useToggleButtonGroup](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/button/useToggleButtonGroup.ts)), `aria-selected` on `role="tab"` in Carbon ([Switch.tsx](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/react/src/components/Switch/Switch.tsx)). The stylesheet selects on the one the project's code sets.
- [moderate] An empty selection is reachable in some code and drawn by no frame: MUI's exclusive group passes `null` when the selected button is pressed again ([ToggleButtonGroup.js](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/ToggleButtonGroup/ToggleButtonGroup.js)), while Primer falls back to the first segment ([SegmentedControl.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.tsx)). The project's code sets the guard, since Figma's one-always-selected rule cannot ([*Segmented control*](#segmented-control), How).
- [moderate] Selected pairs with every pointer state: MUI computes a selected-and-hover fill of its own ([ToggleButton.js](https://raw.githubusercontent.com/mui/material-ui/master/packages/mui-material/src/ToggleButton/ToggleButton.js)), so Selected=True draws its own Hover, Press and Focus (figma-standard rule 48).
- [moderate] Primer disables with `aria-disabled`, the focusable case of figma-standard rule 2, so the set draws Disabled with Rest and with Focus ([SegmentedControlButton.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControlButton.tsx)), which leaves the button focusable and hoverable; the stylesheet resets the hover look under `[aria-disabled="true"]` so code matches the frame.

**Differences**
- [weak] Selected is a variant set on each segment in Figma and one value held by the group in code, because Figma has no group value ([*In Figma*](#in-figma), Variants; Mapping). Primer's kit folds it into its `state` enum (`state=selected` becomes `selected`; [SegmentedControl.figma.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.figma.tsx)), as Cloudscape's and PatternFly's kits do (read 2026-12-22); this build keeps a `Selected` axis apart from `State` (figma-standard rules 1 to 4).
- [weak] One Figma build serves the pressed-buttons build and the radio build; the Mapping row names both, and the project's context document records which its code uses ([*In code*](#in-code), Element).
- [weak] Primer's `variant` turns the control into an `ActionMenu` at a breakpoint ([SegmentedControl.tsx](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.tsx)); Figma draws that with the menu component, not as a variant of this set.

**Check**
- *Script*: the component contract lists the control's and the segment's axes beside the group's and segment's props; an axis with no prop, or `Selected` mapped to anything but the group's value, is a finding unless *Differences* names it (design-code-parity).
- *Judgement*: could a developer build every segment frame from one selected attribute and the browser's states, and does the project record which role its group takes?

**Sources.** Primer's SegmentedControl source and Code Connect file, Carbon's ContentSwitcher and Switch source and Code Connect file, MUI's ToggleButton and ToggleButtonGroup, React Aria's useToggleButtonGroup and Radix's toggle-group, all as linked. They agree on a group of items and split three ways on the selected attribute.

## In code

**Element**
- [contested] A `role="group"` of `button`s with `aria-pressed`, or a radio group. Primer renders a labelled `ul` of buttons with `aria-pressed`; React Aria sets `role="radiogroup"` and `role="radio"` when the selection is single ([useToggleButtonGroup](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/react-aria/src/button/useToggleButtonGroup.ts)), and Radix does the same for `type="single"`. [*Segmented control*](#segmented-control)'s Build shows both.
- [required] A disabled segment keeps its place with `disabled` or `aria-disabled="true"` on its own button, never on the group (code-standard rules 9 and 62); Primer sets `aria-disabled`.

**Props**
- [strong] The group takes the value, a change handler and `size`; each segment takes its label, icon and `disabled`. Primer (`onChange(selectedIndex)`, `size`, `fullWidth`, segment `selected`, `leadingVisual`, `count`), MUI (`exclusive`, `value`, `onChange`, `size`, `fullWidth`) and React Aria (`selectionMode`, `selectedKeys`, `disallowEmptySelection`) share this shape.
- [contested] **Equal segments filling the width, or segments hugging their labels.** Equal: Apple, "Within a segmented control, all segments are usually equal in width" ([Apple segmented controls](https://developer.apple.com/tutorials/data/design/human-interface-guidelines/segmented-controls.json)), and UIKit's `apportionsSegmentWidthsByContent`, which sizes segments by their content, is off by default ([UIKit](https://developer.apple.com/tutorials/data/documentation/uikit/uisegmentedcontrol/apportionssegmentwidthsbycontent.json)); Carbon, "Each content tab in the group should be the same width" ([Carbon content switcher](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/content-switcher/usage.mdx)). Hugging, with an opt-in fill: Primer's `fullWidth`, "Whether the control fills the width of its parent" ([Primer SegmentedControl docs](https://raw.githubusercontent.com/primer/react/main/packages/react/src/SegmentedControl/SegmentedControl.docs.json)), MUI's `fullWidth`, and Spectrum's `isJustified` (React Spectrum S2 SegmentedControl). The project decides.
- [weak] Primer's `variant` switches the control, per viewport, to `hideLabels` or `dropdown`: the menu the *How* part asks for on a small screen.
- [required] An icon-only segment follows code-standard rule 18, as Primer's `SegmentedControl.IconButton` does.

**Check**
- *Script*: the parity loop compares each segment variant with its frame (design-code-parity); tools/ui-check/check.mjs counts segments (design-standard rule 4); a test could assert exactly one segment is pressed after any click.
- *Judgement*: does the control apply its choice at once, and does it become a menu where it no longer fits?

**Sources.** Primer, MUI, React Aria and Radix sources as linked; they split on the role (pressed buttons or radios).
