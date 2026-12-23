# Time picker

A time picker is a field for one time of day, typed, stepped by segment or chosen from a list of slots. This page owns the time picker as a component, in design, in Figma and in code: its parts, the list of times, the segmented field, the AM/PM and time zone controls, and its states. What spans time entry stays in [selection: *Time entry*](../patterns/selection.md#time-entry): which control to use, the slot step, how typed times are read, 12 or 24 hours, writing a time, the time zone, and the native `input type="time"`. A time that goes with a date is [date picker](date-picker.md) for its date. The list's roles, matching and keys are [combobox](combobox.md), and its options' own selection and focus are [listbox](listbox.md); a segment's keys build on [number input: *Steppers and keyboard*](number-input.md#steppers-and-keyboard). Related: [text input](text-input.md), [select](select.md), [popover](popover.md).

```kb-facts
{
  "kind": "time-picker",
  "parts": [
    { "part": "field", "element": "input[type=text]", "role": "textbox", "name": ["label", "aria-labelledby"], "aria": ["aria-describedby", "aria-invalid", "aria-readonly"], "pseudo": [":focus-visible", ":disabled", ":read-only", ":user-invalid"], "keys": ["Printable"], "focus": ["self"] },
    { "part": "segments", "element": null, "role": "group", "name": ["aria-labelledby"], "aria": ["aria-describedby", "aria-disabled"], "pseudo": [":focus-within"], "keys": ["ArrowLeft", "ArrowRight"], "focus": [] },
    { "part": "segment", "element": null, "role": "spinbutton", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-valuetext", "aria-invalid", "aria-readonly", "aria-describedby"], "pseudo": [":focus-visible"], "keys": ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", "Printable", "Backspace"], "focus": ["self"] },
    { "part": "period", "element": "select", "role": "combobox", "name": ["label", "aria-label"], "aria": ["aria-readonly"], "pseudo": [":focus-visible", ":disabled"], "keys": ["ArrowUp", "ArrowDown", "Printable"], "focus": ["self"] },
    { "part": "time-zone", "element": "select", "role": "combobox", "name": ["label", "aria-label"], "aria": ["aria-readonly"], "pseudo": [":focus-visible", ":disabled"], "keys": ["ArrowUp", "ArrowDown", "Printable"], "focus": ["self"] },
    { "part": "time-button", "element": "button", "role": "button", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-expanded"], "pseudo": [":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "listbox", "element": null, "role": "listbox", "name": ["aria-label", "aria-labelledby"], "aria": [], "pseudo": [":popover-open"], "keys": ["ArrowUp", "ArrowDown", "Enter", "Escape"], "focus": [] },
    { "part": "option", "element": null, "role": "option", "name": ["content"], "aria": ["aria-selected", "aria-disabled"], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/", "https://www.w3.org/WAI/ARIA/apg/patterns/combobox/", "https://www.w3.org/TR/wai-aria-1.2/#spinbutton", "https://www.w3.org/TR/wai-aria-1.2/#group", "https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts", "https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateField.ts", "https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TimePicker/TimePicker.tsx", "https://github.com/uswds/uswds/blob/develop/packages/usa-time-picker/src/index.js"]
}
```

## Overview

**Use when / don't use**
- [moderate] Use to schedule a time, such as a meeting. USWDS: "schedule a time from common, consistent increments, such as planning a meeting time in 30-minute blocks" ([USWDS time picker](https://designsystem.digital.gov/components/time-picker/)); Carbon: "when a specific time needs to be scheduled, such as planning a meeting time" ([Carbon date and time pickers](https://carbondesignsystem.com/components/date-picker/usage/)).
- [weak] Don't use for an exact past time. USWDS: "Plain text input is more appropriate for historical exact times, like time of birth" ([USWDS time picker](https://designsystem.digital.gov/components/time-picker/)).
- [weak] Don't use for a time relative to now ("in one hour", "tonight"). Carbon builds that "by using the standard select component" ([Carbon date and time pickers](https://carbondesignsystem.com/components/date-picker/usage/)).

Which control a time takes (a field, segments, a list of slots, a dial or radios) is [selection: *Time entry*](../patterns/selection.md#time-entry).

**Anatomy**
- [strong] A label, a field holding hours and minutes, and a hint or error line. Carbon names "Label" and "Hour and minute field" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)); Atlassian "Label" and "Time input field" ([Atlassian time picker](https://atlassian.design/components/datetime-picker/time-picker/usage)); PatternFly "Time field" ([PatternFly time picker](https://www.patternfly.org/components/date-and-time/time-picker/design-guidelines)).
- [strong] Where the build offers slots, a list of times opens under the field. Atlassian's "Time dropdown" ([Atlassian](https://atlassian.design/components/datetime-picker/time-picker/usage)), PatternFly's "Menu" of "times in set increments" ([PatternFly](https://www.patternfly.org/components/date-and-time/time-picker/design-guidelines)), and USWDS's combo box options ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-time-picker/src/index.js)).
- [contested] **Where AM or PM is chosen.** A select beside the field: Carbon's "AM/PM selector" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). A segment inside the field: React Aria's `dayPeriod` segment ([useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts)). A toggle beside the hours: Material's "Period selector" ([MDC-Android time picker](https://github.com/material-components/material-components-android/blob/master/docs/components/TimePicker.md)). In each option's text: USWDS writes `9:30am` ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-time-picker/src/index.js)). Nowhere: Cloudscape's 12-hour mode has "no option for picking AM or PM" ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/time-input/interfaces.ts)). The project picks.
- [weak] An optional time zone select sits last in the row: Carbon's "Timezone selector" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). When a zone is needed is [selection](../patterns/selection.md#time-entry).
- [required] The field, each segment, each select and the list's active option show focus (WCAG 2.4.7; figma-standard rule 39).

## The field and the list of times

**Use when / don't use**
- [contested] **The list only, or any typed time.** List only: Atlassian's `timeIsEditable` defaults to `false`, so only listed times are chosen ([Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/time-picker.js)); USWDS types "to filter options" ([USWDS time picker](https://designsystem.digital.gov/components/time-picker/)); Fluent's typing is an opt-in `freeform` ([Fluent TimePicker types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-timepicker-compat/library/src/components/TimePicker/TimePicker.types.ts)). Any time: PatternFly, "a user could type in 12:38 PM despite the list of options only showing 12:30 PM and 1:00 PM" ([PatternFly time picker](https://www.patternfly.org/components/date-and-time/time-picker/design-guidelines)). The project picks.

**How**
- [contested] **What opens the list.** Focus: PatternFly's focused field "Indicates that menu list of time options is open" ([PatternFly](https://www.patternfly.org/components/date-and-time/time-picker/design-guidelines)), and Atlassian opens on focus by default (`openMenuOnFocus`, [Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/time-picker.js)). A clock button: Atlassian's `shouldShowTimeButton`, after which "keyboard focus alone does not open the list" ([Atlassian examples](https://atlassian.design/components/datetime-picker/time-picker/examples)). The project picks.
- [weak] A clock button is named with the field's label, as the [date picker's](date-picker.md#the-field-the-button-and-the-popup) calendar button is: Atlassian joins them, `${label}, ${openTimeLabel}`, default "Open time picker" ([Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/time-picker.js)).
- [strong] **A first and last time are settings.** USWDS `data-min-time` and `data-max-time`, defaults `00:00` and `23:59` ([USWDS time picker](https://designsystem.digital.gov/components/time-picker/)); PatternFly `minTime` and `maxTime` ([PatternFly source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TimePicker/TimePicker.tsx)); Fluent `startHour` and `endHour` ([Fluent types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-timepicker-compat/library/src/components/TimePicker/TimePicker.types.ts)); React Aria `minValue` and `maxValue` ([React Stately types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts)).
- [moderate] **A badly formed time and one out of range are different errors.** PatternFly has `invalidFormatErrorMessage` and `invalidMinMaxErrorMessage` ([PatternFly source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TimePicker/TimePicker.tsx)); Fluent returns `invalid-input`, `out-of-bounds` or `required-input` ([Fluent types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-timepicker-compat/library/src/components/TimePicker/TimePicker.types.ts)). What each says is [selection](../patterns/selection.md#time-entry).
- [weak] **On open, the list scrolls to the current value**, or to the closest hour where there is no exact match ([PatternFly source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TimePicker/TimePicker.tsx)).
- [weak] **An end field waits for its start.** PatternFly: "Until the user selects a start time, the end time field will be disabled" ([PatternFly](https://www.patternfly.org/components/date-and-time/time-picker/design-guidelines)). How the end is read against the start is [selection](../patterns/selection.md#time-entry).

**Cases**
- A booking field that refuses 12:38 although the list showed only half hours → decide list only or any time, and say which in the hint.
- A clinic open 08:00 to 18:00 lists all 48 half hours → set the first and last time.
- One error for both 25:00 and 19:00 after closing → one message for the format, one naming the range.
- An icon-only clock button announced as "button" → name it with the field's label, as Atlassian does.

**Accessibility**
- [required] 4.1.2: the clock button has a name and exposes whether the list is open. 2.1.1: the list works from the keyboard. 1.3.1: the label and hint are tied to the field. 3.3.1: an error is given in text.
- [required] Implementation: code-standard rule 15 (the hint is the field's description), code-standard rule 20 (typing works without script). In Figma: figma-standard rule 39 for the field, the button and the options.

**Build**
- [required] The field with a list is a combobox, whose roles, matching and keys [combobox](combobox.md#combobox-and-autocomplete) owns ([APG combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)). USWDS builds on its combo box ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-time-picker/src/index.js)); Fluent's TimePicker takes `ComboboxSlots` ([Fluent types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-timepicker-compat/library/src/components/TimePicker/TimePicker.types.ts)).
- [moderate] The submitted value is 24-hour `HH:mm` whatever the display. USWDS writes each option's value as `HH:mm` and its text as `9:30am` ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-time-picker/src/index.js)); the native input's value is always 24-hour ([MDN `input type="time"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time)).
- [required] Without script the field stays a text input that submits, and the list is added by the script (code-standard rule 20). USWDS starts from a plain `input` and builds the list on it ([USWDS time picker](https://designsystem.digital.gov/components/time-picker/)).
- [required] An AM/PM or time zone select has its own name saying what it holds (WCAG 4.1.2). Carbon's `TimePickerSelect` defaults to `aria-label="open list of options"`, which names neither ([Carbon TimePickerSelect source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TimePickerSelect/TimePickerSelect.tsx)).

**Check**
- *Script:* could check that the clock button has a name and `aria-expanded`, type a time outside the range and assert an error names it, and submit a typed time with scripts off.
- *Judgement:* Is the person told whether a time off the list will be accepted?

**Sources:** USWDS, Atlassian, PatternFly, Fluent, React Aria, Carbon, APG and MDN as linked. Whether typing is free splits the systems; it is not ruled here.

## The segmented field

**Use when / don't use**
- [weak] A segmented field holds hours, minutes and, where shown, seconds and AM/PM, each "an individually editable segment" ([React Aria TimeField](https://react-spectrum.adobe.com/react-aria/TimeField.html)). Cloudscape instead masks one input to `hh:mm:ss` ([Cloudscape TimeInput source](https://github.com/cloudscape-design/components/blob/main/src/time-input/internal.tsx)). Choosing it is [selection](../patterns/selection.md#time-entry).

**How**
- [moderate] **Each segment is a spin button inside a group named by the label.** React Aria gives the field `role="group"` and each segment the spin button's props ([useDateField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateField.ts); [useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts)). The APG gives "an hour-and-minute spinner" as its example ([APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/)).
- [moderate] **Arrow Up and Down step the focused segment; Arrow Left and Right move between segments.** The APG's spin button keys ([APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/)); React Aria moves on Left and Right ([useDatePickerGroup](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDatePickerGroup.ts)). Page Up, Page Down, Home and End are [number input](number-input.md#steppers-and-keyboard)'s.
- [weak] **Each segment's name starts with its unit**, then the field's label, "because VoiceOver on iOS does not announce groups" ([useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts)).
- [weak] **On iOS each segment is a text box**, since "spinbuttons cannot be focused with VoiceOver on iOS" ([useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts)).
- [weak] **The hint is read on the first segment only**, unless the field is invalid, so it is not repeated at each segment ([useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts)).
- [contested] **Seconds shown by default, or not.** Minutes are the default smallest unit in React Aria (`granularity`, default `'minute'`), and seconds are opt-in in Fluent (`showSeconds`) and PatternFly (`includeSeconds`) (sources above). Cloudscape's `format` defaults to `hh:mm:ss` ([Cloudscape TimeInput source](https://github.com/cloudscape-design/components/blob/main/src/time-input/internal.tsx)). The project picks.

**Cases**
- A segmented field that a VoiceOver user on iPhone cannot enter → segments exposed as text boxes on iOS, as React Aria does.
- A screen reader hears a spin button and a 9 with no unit → name each segment with its unit, then the label.
- A meeting time asked to the second → set the smallest unit to minutes.

**Accessibility**
- [required] 4.1.2: each segment has a name and exposes its value, minimum and maximum. 2.1.1: every segment is set from the keyboard. 1.3.1: the segments are grouped under the label.
- [required] Implementation: code-standard rule 15 (the hint is a description), code-standard rule 20 (a text input without script).

**Build**
- [strong] Each segment carries `aria-valuenow`, `aria-valuemin` and `aria-valuemax` (WAI-ARIA 1.2 [`spinbutton`](https://www.w3.org/TR/wai-aria-1.2/#spinbutton): authors "SHOULD set the aria-valuenow attribute when the spinbutton has a value"), and an `aria-valuetext` such as `9 AM` where the number alone is unclear; React Aria formats the hour segment's text with its period ([useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts)).
- [moderate] Separators such as the colon are `aria-hidden` and take no focus; numeric segments set `inputmode="numeric"`, and the AM/PM segment none ([useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts); [number input](number-input.md)).
- [weak] The value submits through a hidden input named for the field: React Aria renders `HiddenDateInput` in its `TimeField` ([React Aria DateField.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DateField.tsx)).

**Check**
- *Script:* could assert each segment has a name with its unit, `aria-valuenow` within its range, and that Arrow Right moves focus to the next segment.
- *Judgement:* Can a person type "0930" straight through without moving between segments by hand?

**Sources:** React Aria, Cloudscape, Fluent, PatternFly and APG as linked. Only React Aria ships segments among the systems read; its iOS notes are one system's findings.

## In Figma

**Layers**
- [required] Auto layout throughout: `Label`, then the `Field` row holding `Value`, any AM/PM and time zone controls and the `Time button`, then `Description` or `Error message`, as [text input: *In Figma*](text-input.md#in-figma) orders a field (figma-standard rules 10 and 33).
- [weak] The AM/PM and time zone controls are nested select instances. Carbon nests a `_Time picker item` field and two `Select` instances (the Carbon kit, read 2026-12-22).
- [strong] The open list is a component of its own: Atlassian's `Slot content / Times (Scrollable)`, PatternFly's `Time picker menu`, and USWDS's `.dropdown` (the Atlassian, PatternFly and USWDS kits, read 2026-12-22).
- [required] Controls that trail the field sit after it in auto-layout order, so a right-to-left page mirrors them (figma-standard rule 50).

**Properties**
- [required] `Label`, `Value`, `Placeholder`, `Description` and `Error message` are text properties in the code's words, each optional one under its `Show …` boolean (figma-standard rules 5, 21 and 37). Carbon's kit has `Show label` and `Show toggletip` booleans (the Carbon kit, read 2026-12-22).
- [contested] **How 12 or 24 hours is drawn.** Material 3's dial has a `Format` axis, `12 hour` and `24 hour`; Carbon's fluid picker an `AM` axis; Carbon's default picker a nested AM/PM select (the Material 3 and Carbon kits, read 2026-12-22). The project picks.

**Variants and states**
- [contested] **How the open list is drawn.** PatternFly's `Time picker toggle` has `Open` as a `State` value; USWDS has a `dropdown` boolean; Atlassian draws only the list; Carbon and Material 3 draw no open frame (the PatternFly, USWDS, Atlassian, Carbon and Material 3 kits, read 2026-12-22). figma-standard rule 57 picks a False/True `Open`.
- [strong] The kits put validation on `State`: Carbon's `Error` and `Warning`, PatternFly's `Invalid`, USWDS's `error` and `success` (the same kits, read 2026-12-22). figma-standard rule 57 departs: one `Validation` axis, `None` first.
- [required] The field's axes are the text input's, `Size → Has value → Validation → Disabled → State`, with `Open` beside them (figma-standard rules 1, 2 and 57); `Read-only` is a `State` value, as on the text input.
- [required] The picker sets the nested list's and selects' states from its own properties, and does not ask the designer to open the instance (figma-standard rule 7).
- [weak] Material 3 draws a dial, not a field: a `Clock face` with `Hour` instances, an AM/PM selector and an `Orientation` axis, with no validation state (the Material 3 kit, read 2026-12-22).

**Tokens**
- [required] The field, the selects, the list surface and its options are bound as figma-standard rules 24, 28 and 29 ask. Carbon binds `field` and `border-strong`; Atlassian `color/border/input` (the Carbon and Atlassian kits, read 2026-12-22).
- [required] The AM/PM choice and a disabled option differ beyond colour (WCAG 1.4.1), and their text meets the project's floor (figma-standard rule 32).
- [required] Hover, focus and selected options bind their own state's tokens (figma-standard rule 48); component tokens, where the project has them, follow figma-standard rule 49.

**Check**
- *Script*: figma-components-audit runs the rules cited above on the field set and the list set; the contract lists `Open`, `Has value`, `Validation`, `Size` and `State=Read-only` for the parity report.
- *Judgement*: can a designer show the list open with the current time active, and the field in error?

**Sources.** The Carbon, Atlassian, Material 3, PatternFly and USWDS kits, read 2026-12-22; Carbon's Code Connect file. Cloudscape's, Fluent 2's and Primer's kits draw no time picker; Codex's draws only a browser's native date and time popup; Elastic's has only a time list inside its date picker.

## Alignment with code

**Structure**
- [strong] Code ships a field with optional parts around it. Carbon's `TimePicker` takes `TimePickerSelect` children for AM/PM and the time zone ([Carbon TimePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TimePicker/TimePicker.tsx)); PatternFly's renders a `TextInput` and a `Menu` in a `Popper` ([PatternFly source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/TimePicker/TimePicker.tsx)); React Aria's `TimeField` holds a `DateInput` of `DateSegment`s ([React Aria DateField.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DateField.tsx)).
- [moderate] Others build on a selection control: Atlassian on its `Select` ([Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/time-picker.js)), Fluent on its `Combobox` ([Fluent types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-timepicker-compat/library/src/components/TimePicker/TimePicker.types.ts)). Elastic's time list is `showTimeSelectOnly` on its date picker ([EUI date_picker.tsx](https://github.com/elastic/eui/blob/main/packages/eui/src/components/date_picker/date_picker.tsx)).

**Mapping**
- [required] Each Figma property maps to one attribute, prop or pseudo-class, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)). Carbon's names are from its Code Connect file ([TimePicker.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/TimePicker/TimePicker.figma.ts)):

  | Figma | Code |
  |---|---|
  | `Open=True` | `aria-expanded="true"` on the field or button; PatternFly `isOpen`; Fluent `open` |
  | `Has value=True` | a `value` on the field |
  | `Validation=Error` | `aria-invalid="true"`; Carbon `invalid` with `invalidText` |
  | `Validation=Warning` | Carbon `warning` with `warningText` |
  | `Disabled=True` | `disabled` on the field and its selects |
  | `State=Read-only` | `readonly` on the field; Carbon `readOnly`, which sets `aria-readonly` on its selects |
  | `State=Focus`, `Hover` | `:focus-visible`, `:hover`, set by the browser |
  | `Size` | Carbon `size` (`sm`, `md`, `lg`) |
  | `Show label=False` | Carbon `hideLabel` |

**States**
- [moderate] React Aria sets the field's states as data attributes: `data-invalid`, `data-disabled`, `data-readonly` and `data-required`; its `DateInput` adds `data-focus-within` and `data-focus-visible` ([React Aria DateField.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DateField.tsx)). An empty segment takes `data-placeholder` ([useDateSegment](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateSegment.ts)).
- [moderate] Open is a state code reaches from a click or a key, and a prop sets it in PatternFly and Fluent (`isOpen`; `open`). Carbon's picker has no list, so its kit draws no open frame (sources above).

**Differences**
- [required] `Validation` is an axis of its own where Carbon's kit puts `Error` and `Warning` on `State` (figma-standard rule 57).
- [required] `Disabled` is its own property where Carbon's kit puts it on `State` (figma-standard rules 1 and 2).
- [weak] Carbon's `Skeleton` `State` value has nothing to map to: its Code Connect notes "Skeleton also has no TimePickerSkeleton to map to" ([TimePicker.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/TimePicker/TimePicker.figma.ts)).

**Check**
- *Script*: the component contract lists the field set and the list set beside the code's props; an `Open` with no `aria-expanded`, or a `Validation` value with no prop, shows in the parity report (design-code-parity).
- *Judgement*: does the stylesheet read the open state from `aria-expanded` rather than a class of its own?

**Sources.** Carbon, PatternFly, React Aria, Atlassian, Fluent and Elastic source and Carbon's Code Connect file as linked; figma-standard rule 57 for `Open` and `Validation`.

## In code

**Element**
- [contested] A native `input type="time"`, or a text field with a script-built list or segments. The native input's display is the browser's, as [selection: *Time entry*](../patterns/selection.md#time-entry) records. Carbon, PatternFly, USWDS, Fluent, Atlassian, Cloudscape and React Aria build their own (sources above). Code-standard rules 8 and 20 keep a native field under any enhancement.

**Props**
- [strong] `value` and `onChange`, a first and last time, the slot step, the hour cycle, the smallest unit, `placeholder`, `disabled`, `readOnly` and an invalid state. PatternFly: `minTime`, `maxTime`, `stepMinutes`, `is24Hour`, `includeSeconds`; Fluent: `startHour`, `endHour`, `increment`, `hourCycle`, `showSeconds`; React Aria: `minValue`, `maxValue`, `hourCycle`, `granularity`, `isReadOnly` (sources above).
- [contested] **The default hour cycle.** From the locale: React Aria's `hourCycle` and Fluent's, `undefined` by default (sources above). 12 hours: PatternFly's `is24Hour` is opt-in, and Carbon's default `pattern` accepts only `1` to `12` ([Carbon TimePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TimePicker/TimePicker.tsx)). 24 hours: Cloudscape's `use24Hour` defaults to `true` ([Cloudscape TimeInput source](https://github.com/cloudscape-design/components/blob/main/src/time-input/internal.tsx)). The project picks; which it shows is [selection](../patterns/selection.md#time-entry).
- [weak] Carbon's field is a text input with `maxLength` 5 and `placeholder` `hh:mm` ([Carbon TimePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/TimePicker/TimePicker.tsx)); a format in the placeholder is [text input: *Placeholder text*](text-input.md#placeholder-text)'s question.

**Check**
- *Script*: the parity loop compares the field, the open list and an option with their frames (design-code-parity); a form test submits a typed time with scripts off.
- *Judgement*: does the submitted value stay 24-hour `HH:mm` whatever the display?

**Sources.** MDN, Carbon, PatternFly, Fluent, React Aria, Cloudscape, USWDS and Atlassian as linked.
