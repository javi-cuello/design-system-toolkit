# Switch

A switch turns one setting on or off, and the change takes effect the moment it flips. This page owns the switch as a component, in design, in Figma and in code: its label, its on and off text, saving and failure, and its states. What spans the selection controls stays in [`../patterns/selection.md`](../patterns/selection.md): choosing between a switch and a checkbox, and every other value control; whether a setting saves itself is [interaction: saving](../design/interaction.md#saving-explicit-or-automatic) and [settings: saving settings](../patterns/settings.md#saving-settings). Related: [checkbox](checkbox.md), [segmented control](segmented-control.md), [button](button.md) (a toggle button with `aria-pressed`).

```kb-facts
{
  "kind": "switch",
  "parts": [
    { "part": "switch", "element": "input[type=checkbox]", "role": "switch", "name": ["label", "aria-labelledby", "aria-label"], "aria": ["aria-describedby"], "pseudo": [":checked", ":hover", ":active", ":focus-visible", ":disabled"], "keys": ["Space"], "focus": ["self"] },
    { "part": "save-status", "element": null, "role": "status", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/switch/", "https://www.w3.org/TR/wai-aria-1.2/#switch", "https://www.w3.org/TR/wai-aria-1.2/#status", "https://www.w3.org/TR/html-aam-1.0/#el-input-checkbox", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:checked", "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible"]
}
```

## Overview

**Use when / don't use**
- [moderate] A switch for one two-state setting that applies at once; inside a form saved with a button it is a checkbox. The rule and its cases are [switch (toggle)](#switch-toggle); the comparison with the other controls is [selection: choosing the control](../patterns/selection.md#choosing-the-control).
- [weak] A switch is its own component, not a checkbox variant: it promises a different behaviour (an instant save) and carries a different role, even where both wrap the same native input ([selection: *Build*](../patterns/selection.md#choosing-the-control) keeps controls that differ in kind apart).

**Anatomy**
- [moderate] A track holding a thumb that moves from one end to the other, a label naming the setting, and optional "On" and "Off" text beside the track. Carbon's `Toggle` defaults its side labels to `labelA="Off"` and `labelB="On"` ([Carbon Toggle source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Toggle/Toggle.tsx)); Primer's `ToggleSwitch` to `buttonLabelOn` and `buttonLabelOff`, "On" and "Off" ([Primer ToggleSwitch source](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.tsx)).
- [weak] A save status line beside it for a save that takes time or fails, part of the component's layout rather than a toast ([switch (toggle): *How*](#switch-toggle)).
- [required] The label is part of the target: a click on it toggles the switch, as a `label` bound to its input does in HTML, so under WCAG 2.5.8 the track and its label together are the target; figma-standard rule 26 departs: it asks the bare track set for 24 by 24 on its own.
- [required] Focus shows a visible ring around the track (WCAG 2.4.7; figma-standard rule 39).

## Switch (toggle)

**Use when / don't use**
- [moderate] Use for a single setting with two opposing states that takes effect the moment it flips ([NN/g, Kendrick 2018](https://www.nngroup.com/articles/toggle-switch-guidelines/); [Primer toggle switch](https://primer.style/product/components/toggle-switch/guidelines/): "instant-save controls for boolean settings").
- [contested] Don't use inside a form that is saved with a button: people cannot tell whether the switch has acted ([NN/g](https://www.nngroup.com/articles/toggle-switch-guidelines/)). Use a checkbox there.
- [weak] Don't use for more than two states, or for states that are not opposites ([Carbon toggle](https://carbondesignsystem.com/components/toggle/usage/)).
- [weak] Don't use for an agreement or a choice that needs confirming.

**How**
- [moderate] **Label** names the setting that is on when the switch is on: email notifications, show line numbers. Not a command (turn on notifications), which reads wrong once on, and not the state alone. NN/g's test: say the label aloud and append "on/off"; if it does not make sense, rewrite it ([NN/g](https://www.nngroup.com/articles/toggle-switch-guidelines/)).
- [moderate] **State text** "On" / "Off" beside the switch where the track alone is ambiguous ([Carbon](https://carbondesignsystem.com/components/toggle/usage/): three words or fewer; [Primer](https://primer.style/product/components/toggle-switch/guidelines/)).
- [weak] **Feedback.** The new state shows at once. If saving takes time or fails, say so beside the switch ("Saving…", `Couldn't save. Retry`) and return it to its old state on failure (`../design/interaction.md` *Saving*).
- [weak] **Grouped settings** are a list of switches, each its own row with its own label; never a switch that governs others without saying so.
- [weak] **States:** off, on, each with hover, focus, disabled; a pending state if saving is not instant.

**Cases**
- A profile form mixes switches with text fields and a Save button → replace the switches with checkboxes; NN/g's mixed-form failure ([Primer saving](https://primer.style/ui-patterns/saving) says the same: never mix save patterns in one form).
- A switch labelled "Enable" beside a section heading → label it with the setting (`Weekly summary email`); "Enable" names nothing when read alone.
- A switch for `Delete account data` → a button with a confirmation; a switch is for reversible settings, not consequential actions.
- A theme switch with three values (light, dark, system) → a segmented control; a switch holds two states.
- A switch flips, the request fails, and the switch stays on → revert it and say why; a switch that shows a state the system does not have breaks *show state*.

**Accessibility**
- [required] 4.1.2: a switch exposes its state; a native checkbox with `role="switch"` reads as on and off. 3.2.2 On Input: flipping it changes a setting, never the context (no navigation, no new window). 1.4.1 Use of Color: on and off differ by thumb position, not colour alone. 1.4.11 Non-text Contrast (a [code candidate](../../code/candidates.md)) for the track and thumb.
- [required] Implementation: code-standard rule 8 (the native control carries the state), code-standard rule 9, code-standard rule 14 (if the save re-renders the region, focus stays on the switch). In Figma: WCAG 1.4.1 (on and off differ beyond colour), figma-standard rule 39 (focus visible), figma-standard rules 26 and 32.

**Build**
- [required] `<input type="checkbox" role="switch">` with a `label` that never changes with the state; visible "On" and "Off" text is `aria-hidden`, since `checked` is announced ([accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set)).
- [required] On and off are `:checked`; a pending save is `aria-busy="true"` on the host, styled from that attribute (code-standard rule 9).
- [weak] The `change` handler saves; on failure it restores `checked` and writes the reason into a `role="status"` element beside the switch that was in the page from the start ([accessibility: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] Without script, the switch sits in a small form whose submit the script removes (code-standard rule 20); a re-render keeps focus on it (code-standard rule 14).

**Check**
- *Script:* could check that no `form` with a submit button contains a `role="switch"`, that every switch has a name, and that a switch's state change does not navigate.
- *Judgement:* Does the setting take effect now, and does the label read right with "on" and "off" after it?

**Sources:** NN/g and Primer keep switches out of submitted forms; [Carbon](https://carbondesignsystem.com/components/toggle/usage/) says toggles "are commonly used in forms" while also requiring "instant application". [Primer](https://primer.style/product/components/toggle-switch/guidelines/) asks for a label "describing the action" and warns against "state-descriptive labels"; NN/g asks for what the control does when on. Both are met by naming the setting.

## In Figma

**Layers**
- [required] Auto layout throughout. `Switch` is the control alone, the `Track` holding its `Thumb`. `Switch field` holds the label column, a `Switch` instance, the state text and the save status line, in the order the project's layout puts them; the label wraps and the field grows with it (figma-standard rule 33). No group set: a list of switches is a layout, under a `fieldset` and `legend` where it shares a heading ([forms: *Form structure*](../patterns/forms.md#form-structure)). The split follows the code's ([Alignment with code](#alignment-with-code)).
- [required] Each layer is named for its role, the same in every variant: in `Switch`, `Track` and `Thumb`; in `Switch field`, `Label`, `Description`, the nested `Switch`, `State text` (holding the on and off labels) and `Save status` (figma-standard rule 10); the two text names stay apart, so neither means both.
- [strong] Kits draw the bare control as a part inside the labelled one. Carbon nests a private `_Toggle item`, Primer `_ToggleSwitch`, Fluent 2 `.SwitchBase` (the kits named, read 2026-12-22).
- [contested] Kits name the thumb differently: `Thumb` in Fluent 2, `Handle` in Material 3 and Primer, `Dot` in Atlassian (the kits named, read 2026-12-22). The project's code names it (figma-standard rule 10); Radix's part is `Switch.Thumb`.
- [required] The thumb's position comes from the track's auto-layout alignment (start for off, end for on), never a fixed x, so a right-to-left page mirrors which end means on, where the project mirrors (figma-standard rule 50).

**Properties**
- [required] `Switch field` has `Label` as a text property and `Show description` directly above a `Description` text property (figma-standard rules 5, 21 and 37).
- [required] The state text, where the library draws it, sits on `Switch field`, revealed by a `Show state text` boolean directly above two text properties, `On label` and `Off label`, in sentence case for the code's props (Primer's `buttonLabelOn` and `buttonLabelOff`, Carbon's `labelB` and `labelA`), so a project can say "Show" and "Hide" (figma-standard rules 5, 18, 21 and 37). Carbon's kit draws one `State text` property under `Show value`, not two. Primer's draws one `On` text layer (the Carbon and Primer kits, read 2026-12-22).
- [moderate] Where the text sits is drawn as an axis. Fluent 2's `Layout` puts the label after, before or above the switch. Primer's `label position` puts the state text at the start or end (the Fluent 2 and Primer kits, read 2026-12-22).

**Variants and states**
- [required] On is a True/False axis named after the code's `checked`, `False` first (figma-standard rules 1, 21 and 56).
- [required] Both sets have the axes `Size → Checked → Disabled → State`, with `Loading` on `State` (figma-standard rules 1 to 4 and 58).
- [required] Loading is the last `State` value where the project saves switches live, never a boolean beside the states (figma-standard rule 58); Primer's switch carries a `loading` prop and a `loadingLabel` announced after `loadingLabelDelay` ([Primer ToggleSwitch source](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.tsx)), and [switch (toggle): *How*](#switch-toggle) asks for a pending state. Whether the library needs it is figma-standard rule 36's judgement.
- [required] The field owns its switch's state: it sets the nested `Switch`'s variant from its own axes, `Loading` included, and does not expose the instance (figma-standard rule 7), as [checkbox: *In Figma*](checkbox.md#in-figma) sets out.
- [required] On and off differ by the thumb's position as well as colour (WCAG 1.4.1).
- [strong] `Size` only where the code has sizes: Primer ships `small` and `medium`, MUI `small` and `medium` ([MUI Switch source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Switch/Switch.js)). Carbon's kit draws `Default` and `Small`, Atlassian's `regular` and `large`. Material 3, Fluent 2 and Cloudscape draw one size (the kits named, read 2026-12-22); t-shirt values, largest first (figma-standard rule 6).
- [strong] No `Validation` axis: none of the six kits read draws a switch in error. A switch applies at once outside a submitted form, so nothing validates it; a failed save is the `Save status` line and the switch's return to its old state ([switch (toggle): *How*](#switch-toggle)). `Checked` sits beside `State`, not on it, for the reason [checkbox: *In Figma*](checkbox.md#in-figma) gives.

**Tokens**
- [required] The switch and its field are bound as figma-standard rules 24, 28 and 29 ask, the label, state text and save status in text-role tokens.
- [required] The thumb that never changes keeps its resting token in every state, the case figma-standard rule 48 names.
- [required] WCAG 1.4.11 holds for the track's boundary and the thumb against what they sit on, in every mode (beyond figma-standard rule 32, which covers text).
- [required] Component tokens, where the project has them, follow figma-standard rule 49.

**Check**
- *Script*: figma-components-audit runs the rules cited above on the set; the contract lists `Checked`, `Size` and `Loading`, so an axis or value with no code counterpart shows in the parity report.
- *Judgement*: with colour removed, can a designer still tell on from off?

**Sources.** The Carbon, Atlassian, Cloudscape, Material 3, Fluent 2 and Primer kits, read 2026-12-22. PatternFly's switch page holds no component set, and the USWDS, Elastic and Codex kits were not read for it. Primer and Carbon for the parts and property names; React Aria and MUI for the control and field split; MUI for sizes; figma-standard rules 58 and 48 for Loading and the thumb's token.

## Alignment with code

**Structure**
- [moderate] Code splits the switch into a bare control and a field, and the `Switch` and `Switch field` sets mirror it: React Aria `SwitchButton` and `SwitchField`, its single `Switch` deprecated for the pair ([React Aria Switch.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Switch.tsx)); MUI `Switch` inside `FormControlLabel`, which takes the `control`, its `label` and `labelPlacement` ([MUI FormControlLabel types](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/FormControlLabel/FormControlLabel.d.ts)); Radix `Switch.Root` and `Switch.Thumb`, with no label ([Radix switch source](https://github.com/radix-ui/primitives/blob/main/packages/react/switch/src/switch.tsx)).
- [moderate] Primer and Carbon each ship one component, at opposite ends. Primer's `ToggleSwitch` is the bare control with its status text and spinner, named from outside by a required `aria-labelledby` ([Primer ToggleSwitch source](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.tsx), [Primer ToggleSwitch.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.figma.tsx)); Carbon's `Toggle` is the field, with `labelText`, `labelA`, `labelB` and `hideLabel` ([Carbon Toggle.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Toggle/Toggle.figma.ts)). They map to `Switch` and to `Switch field`.
- [strong] No library ships a switch group with a legend: React Aria, Primer, Carbon and Radix export none, which is why [In Figma](#in-figma) draws no group set.

**Mapping**
- [required] Each Figma axis maps to one attribute, property or pseudo-class, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Checked=True` | `checked`, styled from `:checked` |
  | `Checked=False` | nothing |
  | `Size` | `size` |
  | `Disabled=True` | `disabled` on the input |
  | `State=Hover`, `Press`, `Focus` | `:hover`, `:active`, `:focus-visible`, set by the browser |
  | `State=Loading` | `aria-busy="true"` on the host as the styling hook, `aria-disabled` while it saves, and the saving text in a status region; not `aria-busy` alone |
  | `Label`, `Description` | the `label`; the description tied with `aria-describedby` (code-standard rule 15) |
  | `Show state text`, `On label`, `Off label` | visible text marked `aria-hidden`, since the checked state is announced |

**States**
- [required] On the native `input type="checkbox" role="switch"` MUI and React Aria build, the browser sets `:checked` and the pointer and focus states in the mapping. On the `button role="switch"` Carbon and Radix render, `:checked` never matches, since it applies to checkbox and radio inputs and options only ([HTML: `:checked`](https://html.spec.whatwg.org/multipage/semantics-other.html#selector-checked)): on and off are styled from `aria-checked` in Carbon and `data-state="checked"` in Radix ([Carbon Toggle source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Toggle/Toggle.tsx), [Radix switch source](https://github.com/radix-ui/primitives/blob/main/packages/react/switch/src/switch.tsx)).
- [required] A prop sets `checked`, `disabled`, `size` and the pending save. Primer's `loading` refuses clicks while it saves (`acceptsInteraction = !disabled && !loading`, [Primer ToggleSwitch source](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.tsx)), so a press during Loading does nothing and no Loading-and-Press frame is drawn.
- [moderate] Code reaches Loading on either `Checked` value (a save towards on, a save towards off), and the set draws both, since `Checked` sits beside `State` ([In Figma](#in-figma)).
- [weak] A saving switch keeps focus, since Primer's sets `aria-disabled` and not `disabled` while `loading` (source above); Loading and Focus are both `State` values, so the set leaves Loading with focus undrawn and the ring is Focus's (figma-standard rule 58 keeps Loading on `State`).
- [moderate] React Aria sets the states as data attributes (`data-selected`, `data-hovered`, `data-pressed`, `data-focus-visible`; [React Aria Switch.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Switch.tsx)), as [checkbox: *Alignment with code*](checkbox.md#alignment-with-code) describes.

**Differences**
- [required] Loading is a `State` value where code has a `loading` prop, as on the button (figma-standard rule 58); Primer's own kit draws it the same way, its `state=loading` read as `loading` ([Primer ToggleSwitch.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.figma.tsx)). Atlassian's kit departs, drawing `isLoading` as a True/False axis beside its `state` (the Primer and Atlassian kits, read 2026-12-22).
- [weak] No `Validation` axis, though React Aria's `SwitchField` takes `isInvalid` ([React Aria Switch.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Switch.tsx)): a switch that applies at once has nothing to validate, the reason [In Figma](#in-figma) gives.
- [required] The state text sits on `Switch field`, where Primer renders it inside `ToggleSwitch` and maps a `label position` of start or end to `statusLabelPosition` ([Primer ToggleSwitch.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.figma.tsx)): the field owns the nested switch and exposes none of its properties, so text a designer sets lives on the field (figma-standard rule 7).
- [required] `Disabled` is an axis of its own where Carbon's kit folds it into `State` (`State=Disabled`, and its `Read-only`), for the reason [checkbox: *Alignment with code*](checkbox.md#alignment-with-code) gives (figma-standard rule 1). Atlassian (`isDisabled`), Cloudscape (`Enabled`) and Primer's `_ToggleSwitch` (`disabled`) draw it apart. Material 3 and Fluent 2 fold it into state; Cloudscape draws `Read-only` apart too (the kits named, read 2026-12-22).
- [moderate] `Checked` is the code's most common name; Carbon's kit says `Toggled` for `defaultToggled`, and React Aria's prop is `isSelected` ([In code: *Props*](#in-code)). Atlassian's kit draws `isChecked`, Fluent 2's `Checked` and Primer's `checked`. Cloudscape and Material 3 draw `Selected` (the kits named, read 2026-12-22); the mapping row joins them (figma-standard rule 21).

**Check**
- *Script*: the component contract lists both sets beside the code's components and props; a `Loading` value with no `loading` prop, or a field on a library with none, shows in the parity report (design-code-parity).
- *Judgement*: on the project's element, does the stylesheet read on and off from what the element sets (`:checked`, `aria-checked` or `data-state`)?

**Sources.** The Carbon, Atlassian, Cloudscape, Material 3, Fluent 2 and Primer kits, read 2026-12-22. React Aria, MUI, Radix, Primer and Carbon source and Code Connect files as linked; the HTML standard for `:checked`; figma-standard rule 58 for Loading.

## In code

**Element**
- [contested] The native `input type="checkbox" role="switch"` the [switch (toggle): *Build*](#switch-toggle) part sets out. Systems split three ways: MUI and React Aria put `role="switch"` on a native checkbox input ([MUI Switch source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Switch/Switch.js), [React Aria useSwitch](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/switch/useSwitch.ts)); Carbon and Radix render a `button role="switch"` with `aria-checked` ([Carbon Toggle source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Toggle/Toggle.tsx), [Radix switch source](https://github.com/radix-ui/primitives/blob/main/packages/react/switch/src/switch.tsx)); Primer renders a `button` with `aria-pressed`, a toggle button rather than a switch ([Primer ToggleSwitch source](https://github.com/primer/react/blob/main/packages/react/src/ToggleSwitch/ToggleSwitch.tsx)). code-standard rules 8 and 20 take the native input, which keeps its form value and no-script path.
- [strong] Whichever element, the APG's contract holds: role `switch`, `aria-checked` (or `checked`) for on, Space toggles, and the name comes from the visible label ([APG switch](https://www.w3.org/WAI/ARIA/apg/patterns/switch/)).

**Props**
- [strong] `checked` (or `defaultChecked`), `disabled`, `onChange`, `size`, and the label; Primer adds `loading`, `loadingLabel`, `buttonLabelOn` and `buttonLabelOff`; Carbon names on `toggled` with `labelA`, `labelB` and `hideLabel`; React Aria `isSelected`; MUI `checked` and `size`. All four carry the same boolean under different names.
- [weak] A pending save is a `loading` prop that keeps the switch focusable and announces what is saving, as Primer does with `aria-disabled` and its `loadingLabel`; not `disabled`, which drops focus ([button: *Loading buttons*](button.md#loading-buttons) holds the same reasoning).

**Check**
- *Script*: the parity loop compares each variant's track, thumb and ring with its frame, the thumb's end mirrored under `dir="rtl"` (design-code-parity); the component contract flags a Figma axis with no prop.
- *Judgement*: does a failed save put the switch back and say why, in place?

**Sources.** MUI, React Aria, Carbon, Radix and Primer source as linked; the APG switch pattern; figma-standard rule 58 for the Loading mapping.
