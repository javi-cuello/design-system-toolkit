# Date picker

A date picker is a text field for one date with a button that opens a calendar beside it. This page owns the date picker as a component, in design, in Figma and in code: its parts, the popup that holds the calendar, the dates it accepts, and its states. What spans date entry stays in [selection: *Date and time entry*](../patterns/selection.md#date-and-time-entry): choosing typed fields or a calendar, what the typed part is, what opens the calendar, where it opens, the format hint and how errors read. The grid, its day cells and its keys are [calendars: *The month grid and the day cell*](../patterns/calendars.md#the-month-grid-and-the-day-cell) and [*Semantics and keyboard*](../patterns/calendars.md#semantics-and-keyboard); the popup's focus and dismissal are [popover](popover.md) and [modal dialog](modal-dialog.md). A start and end date is the [date range picker](date-range-picker.md), and a time of day the [time picker](time-picker.md). Related: [text input](text-input.md), [combobox](combobox.md), [button](button.md).

```kb-facts
{
  "kind": "date-picker",
  "parts": [
    { "part": "picker", "element": null, "role": "group", "name": ["aria-labelledby"], "aria": ["aria-describedby", "aria-disabled"], "pseudo": [":focus-within"], "keys": [], "focus": [] },
    { "part": "field", "element": "input[type=text]", "role": "textbox", "name": ["label", "aria-labelledby"], "aria": ["aria-describedby", "aria-invalid", "aria-readonly"], "pseudo": [":focus-visible", ":disabled", ":read-only", ":invalid", ":user-invalid"], "keys": ["Printable"], "focus": ["self"] },
    { "part": "calendar-button", "element": "button", "role": "button", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-haspopup=dialog", "aria-expanded"], "pseudo": [":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "popup", "element": null, "role": "dialog", "name": ["aria-label"], "aria": ["aria-modal"], "pseudo": [":popover-open"], "keys": ["Escape", "Tab", "Shift+Tab"], "focus": [] },
    { "part": "month", "element": "table", "role": "grid", "name": ["aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Shift+PageUp", "Shift+PageDown"], "focus": ["roving"] },
    { "part": "day", "element": "td", "role": "gridcell", "name": ["content", "aria-label"], "aria": ["aria-selected", "aria-current=date", "aria-disabled"], "pseudo": [":focus-visible"], "keys": ["Enter", "Space"], "focus": ["roving"] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/", "https://www.w3.org/TR/wai-aria-1.2/#group", "https://www.w3.org/TR/wai-aria-1.2/#dialog", "https://www.w3.org/TR/wai-aria-1.2/#grid", "https://www.w3.org/TR/wai-aria-1.2/#aria-current", "https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDatePicker.ts", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date"]
}
```

## Overview

**Use when / don't use**
- [strong] Use for one date near today, or one whose weekday matters, with typing kept beside the calendar; a date the person knows is typed fields. The rule and its sources are [selection: *Date and time entry*](../patterns/selection.md#date-and-time-entry).
- [moderate] USWDS names the two uses: "When users need to schedule or record an event and benefit from the context of a calendar" and "When the day of the week is important" ([USWDS date picker](https://designsystem.digital.gov/components/date-picker/)). Carbon's single picker is "when the user needs to know a date's relationship to other days" ([Carbon date picker](https://carbondesignsystem.com/components/date-picker/usage/)).
- [weak] Don't use for a date of birth: USWDS sends a familiar date to its memorable date component ([USWDS date picker](https://designsystem.digital.gov/components/date-picker/)).

**Anatomy**
- [strong] A label, a text field holding the date, a calendar button at the field's end, a hint or error line, and a popup holding one month. Carbon's anatomy lists "Label", "Date field", "Date format", "Icon" and "Calendar" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)); Atlassian's "Label", "Date input field" and "Calendar" ([Atlassian date picker](https://atlassian.design/components/datetime-picker/date-picker/usage)); React Aria "combines a DateField and a Calendar popover" ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)).
- [strong] The month in the popup has a header with the month and year, previous and next controls, the weekday row and the day cells. Carbon names "Month and year controls", "Previous and next month controls", "Week day" and "Day" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)); USWDS's calendar adds year controls, "Navigate back one year" ([USWDS source](https://raw.githubusercontent.com/uswds/uswds/develop/packages/usa-date-picker/src/index.js)); the Cloudscape kit draws a header, the weekday labels and weeks of day cells (the Cloudscape kit, read 2026-12-22).
- [required] The button has a visible focus ring and a name; the day cells too (WCAG 2.4.7 and 4.1.2; figma-standard rule 39).

## The field, the button and the popup

**Use when / don't use**
- [contested] **A button, or the field alone.** USWDS, React Aria, Cloudscape and APG each put a calendar button beside the field ([USWDS source](https://raw.githubusercontent.com/uswds/uswds/develop/packages/usa-date-picker/src/index.js); [useDatePicker](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDatePicker.ts); [Cloudscape date picker source](https://github.com/cloudscape-design/components/blob/main/src/date-picker/index.tsx); [APG date picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)). Carbon's icon sits in the field and focus opens the calendar ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). Atlassian's button is an option, `shouldShowCalendarButton` ([Atlassian date picker](https://atlassian.design/components/datetime-picker/date-picker/usage)). The project picks; what then opens it is [selection](../patterns/selection.md#date-and-time-entry).

**How**
- [moderate] **The button is named for its action and the field.** Atlassian joins the label and "Open calendar" into the button's name (`${label}, ${openCalendarLabel}`, [Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/date-picker.js)); React Aria labels it "Calendar" with the field's label through `aria-labelledby` ([useDatePicker](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDatePicker.ts)). APG's names the chosen date, which [selection](../patterns/selection.md#date-and-time-entry) covers.
- [moderate] **The button says that it opens something, and whether it is open.** React Aria sets `aria-haspopup="dialog"` and `aria-expanded` from the open state ([useDatePicker](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDatePicker.ts)); USWDS sets `aria-haspopup="true"` with the name "Toggle calendar" ([USWDS source](https://raw.githubusercontent.com/uswds/uswds/develop/packages/usa-date-picker/src/index.js)).
- [contested] **What the popup is.** A modal dialog: APG's is `role="dialog" aria-modal="true" aria-label="Choose Date"` ([APG date picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)). A dialog that is not modal: React Aria's popover holds a `Dialog` ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)), and Cloudscape's is `role="dialog"` inside a focus lock ([Cloudscape source](https://github.com/cloudscape-design/components/blob/main/src/date-picker/index.tsx)). An `application`: Carbon sets that role on its calendar container ([Carbon DatePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePicker/DatePicker.tsx)), as does USWDS ([USWDS source](https://raw.githubusercontent.com/uswds/uswds/develop/packages/usa-date-picker/src/index.js)). No role: Atlassian's popover "has no role, so it takes no focus on open" ([Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/date-picker.js)). The project picks.
- [contested] **Choosing a day commits it, or OK does.** Carbon's `closeOnSelect` and React Aria's `shouldCloseOnSelect` both default to `true` ([Carbon DatePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePicker/DatePicker.tsx); [useDatePickerState](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/useDatePickerState.ts)); Cloudscape closes on the pick ([Cloudscape source](https://github.com/cloudscape-design/components/blob/main/src/date-picker/index.tsx)). APG's dialog also carries "Cancel" and "OK" buttons; OK "updates date in date input" ([APG date picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)). The project picks.
- [moderate] **After a pick, focus returns to the button.** Cloudscape moves focus to its button as the dropdown closes ([Cloudscape source](https://github.com/cloudscape-design/components/blob/main/src/date-picker/index.tsx)); APG's OK and Cancel both move "focus to 'Choose Date' button" ([APG date picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)). Escape is [selection: *Build*](../patterns/selection.md#date-and-time-entry).
- [moderate] **The popup sits below the field, aligned to its start.** React Aria's popover is placed `bottom start` against the whole group ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)); Fluent's `positioning` defaults to below ([Fluent DatePicker types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/DatePicker.types.ts)). Flipping near an edge is [popover: *Placement*](popover.md#placement).
- [weak] **Read-only shows the date and no calendar.** Cloudscape disables its button when `readOnly` and renders the trigger alone ([Cloudscape source](https://github.com/cloudscape-design/components/blob/main/src/date-picker/index.tsx)); Carbon draws a Read-only state ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)).
- [weak] **Disable the whole picker only when no date can be entered.** USWDS: "Disable the entire picker only when users cannot enter any date" ([USWDS date picker](https://designsystem.digital.gov/components/date-picker/)).

**Cases**
- A picker whose calendar is the only way in → keep the field typeable; [selection](../patterns/selection.md#date-and-time-entry) holds the rule.
- An icon-only button announced as "button" → name it "Open calendar" with the field's label, as Atlassian does.
- A calendar popup that a screen reader enters without hearing a role → give it a dialog role and a name ("Choose date"), as APG does.
- A pick that closes the popup and leaves focus on the page body → return focus to the button, as Cloudscape does.
- A read-only booking date that still opens a calendar → show the date as text, with no button.

**Accessibility**
- [required] 4.1.2: the button has a name and exposes whether the popup is open; the popup has a role and a name. 2.1.1: every part works from the keyboard. 2.4.3: focus moves into the popup on open and back on close. 1.3.1: the label and hint are tied to the field.
- [required] Implementation: code-standard rule 15 (the hint is the field's description), code-standard rule 20 (typing works without script), code-standard rule 66 (one ring in the grid). In Figma: figma-standard rules 26 and 39 for the button and the day cells.

**Build**
- [required] A `label` and a text `input` with the hint on `aria-describedby`, a `button` after it, and the calendar in a popup (code-standard rule 15). React Aria groups the three in `role="group"` labelled by the field's label ([useDatePicker](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDatePicker.ts)).
- [required] The button carries `aria-expanded` and `aria-haspopup="dialog"` where the popup is a dialog (WAI-ARIA 1.2 [`aria-haspopup`](https://www.w3.org/TR/wai-aria-1.2/#aria-haspopup)). Opening and closing follow [popover](popover.md#popovers) or [modal dialog: *Focus: in, trapped, returned*](modal-dialog.md#focus-in-trapped-returned).
- [required] Without script the field stays a text input that submits, and the button is added by the script (code-standard rule 20).

The grid, its single Tab stop and its keys are [calendars: *Semantics and keyboard*](../patterns/calendars.md#semantics-and-keyboard); the code side is [accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set).

**Check**
- *Script:* could check that the button has a name and `aria-expanded`, that the popup has a role and a name, that focus lands in the popup on open and on the button after a pick, and that the field still submits with scripts off.
- *Judgement:* Can a person type a date and never open the calendar?

**Sources:** USWDS, Carbon, Atlassian, React Aria, Cloudscape, Fluent and APG as linked. The popup's role and whether a pick commits split the systems; neither is ruled here.

## Available dates, format and locale

**Use when / don't use**
- [strong] Set a first and last date where the question has one (a booking window, a deadline). Carbon's `minDate` and `maxDate`, React Aria's `minValue` and `maxValue`, Fluent's `minDate` and `maxDate`, and USWDS's `data-min-date` and `data-max-date` ([Carbon DatePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePicker/DatePicker.tsx); [React Aria types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts); [Fluent DatePicker types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/DatePicker.types.ts); [USWDS date picker](https://designsystem.digital.gov/components/date-picker/)).
- [strong] Mark single dates unavailable where some days inside the range cannot be chosen (closed days, booked slots). Carbon's `disable`, React Aria's `isDateUnavailable`, Cloudscape's `isDateEnabled`, Atlassian's `disabledDateFilter` and Polaris's `disableSpecificDates` ([Carbon source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePicker/DatePicker.tsx); [React Aria types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts); [Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-picker/interfaces.ts); [Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/date-picker.js); [Polaris DatePicker source](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx)).

**How**
- [moderate] **Say why a date is unavailable.** USWDS: "Explain unavailable dates and controls" ([USWDS date picker](https://designsystem.digital.gov/components/date-picker/)); Cloudscape's `dateDisabledReason` returns the reason for a disabled day ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-picker/interfaces.ts)).
- [strong] **A date out of range is still validated when typed.** HTML's `min` and `max` make an earlier or later value fail "constraint validation" ([MDN `input type="date"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date)); Atlassian says the same of disabled dates, as [selection](../patterns/selection.md#date-and-time-entry) quotes; React Aria's `minValue` and `maxValue` feed its validation ([React Aria types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts)).
- [contested] **The week's first day: from the locale, or fixed.** Cloudscape's `startOfWeek` is "defined by the locale" by default ([Cloudscape calendar interfaces](https://github.com/cloudscape-design/components/blob/main/src/calendar/interfaces.ts)); Atlassian falls back to the locale's first day ([Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/date-picker.js)). Fluent's `firstDayOfWeek` defaults to Sunday ([Fluent DatePicker types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/DatePicker.types.ts)), as does Polaris's `weekStartsOn = 0` ([Polaris source](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx)). The project picks.
- [moderate] **The shown format is a setting; the submitted value is not.** Carbon's `dateFormat` defaults to `m/d/Y` ([Carbon source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePicker/DatePicker.tsx)); Cloudscape's `format` is `iso`, `long-localized` or `slashed` ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-picker/interfaces.ts)). The native input shows the locale's format and submits `yyyy-mm-dd` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date)).
- [weak] **The locale sets month names and weekday labels.** Atlassian: "Ensure that locale is appropriately set" ([Atlassian date picker](https://atlassian.design/components/datetime-picker/date-picker/usage)). The format hint and how typing is read are [selection](../patterns/selection.md#date-and-time-entry).

**Cases**
- A clinic picker greys out Sundays with no reason given → add the reason to the day's name or the hint ("Closed on Sundays").
- A deadline field whose calendar stops at 31 March accepts a typed 2 April → validate the typed date against the same range.
- A picker for a European audience starts its week on Sunday → take the first day from the locale.
- A field shows `03/04/2027` to readers in two countries → show the month as a word, or a format hint in the label.

**Accessibility**
- [required] 3.3.1 and 3.3.3: a typed date outside the range gets an error in text that says the range. 3.3.2: the range is stated, not only shown as greyed days. 4.1.2: an unavailable day exposes `aria-disabled`. 1.4.1: unavailable days differ by more than colour.
- [required] Implementation: code-standard rule 9 (disabled is the day's own state), code-standard rule 15 (the range in the hint, as a description). In Figma: figma-standard rule 32 for the greyed day's text.

**Build**
- [required] The range goes on the field as `min` and `max` in `yyyy-mm-dd` where the field is a native date input, and the server checks it again ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date); code-standard rule 20).
- [moderate] An unavailable day is `aria-disabled="true"` on its cell, styled from that attribute; React Aria exposes `data-unavailable` and `data-disabled` ([React Aria Calendar.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Calendar.tsx)). Whether it stays in focus order is [calendars](../patterns/calendars.md#semantics-and-keyboard).
- [weak] The reason for an unavailable day joins its name, so it is heard on focus, as Cloudscape's `dateDisabledReason` does ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-picker/interfaces.ts)).

**Check**
- *Script:* could type a date outside the range and assert an error names the range; assert each unavailable day carries `aria-disabled`; switch the locale and assert the first weekday moves.
- *Judgement:* Would a person who meets a greyed day know why it cannot be chosen?

**Sources:** Carbon, React Aria, Fluent, USWDS, Cloudscape, Atlassian, Polaris and MDN as linked. The week's first day is contested; no system read says which default suits a single-locale product.

## In Figma

**Layers**
- [required] Auto layout throughout: `Label`, then the `Field` row holding `Value` and the `Calendar button`, then `Description` or `Error message`, as [text input: *In Figma*](text-input.md#in-figma) orders a field (figma-standard rules 10 and 33).
- [moderate] The open frame nests the calendar as an instance under the field. Carbon's open variant nests `_Date picker calendar`; Cloudscape's nests `Calendar (Atom)`; USWDS's shows a `Calendar` layer (the Carbon, Cloudscape and USWDS kits, read 2026-12-22).
- [moderate] The month and its day cell are sets of their own, shared with a standalone calendar. Atlassian and PatternFly draw them on a separate calendar page; Carbon keeps private `_Date picker calendar day item` and `_Date picker month pagination` sets (the Atlassian, PatternFly and Carbon kits, read 2026-12-22).
- [required] The button sits last in the field row by auto-layout order, so a right-to-left page mirrors it (figma-standard rule 50).

**Properties**
- [required] `Label`, `Value`, `Placeholder`, `Description` and `Error message` are text properties in the code's words, each optional one under its `Show …` boolean (figma-standard rules 5, 21 and 37). Carbon's kit names them `Label text`, `Date selected`, `Date unselected`, `Helper text` and `Error text` (the Carbon kit, read 2026-12-22).
- [moderate] Whether the field holds a date is `Has value`, as on the text input; Carbon draws it as `Date filled` (the Carbon kit, read 2026-12-22).

**Variants and states**
- [contested] **How the open frame is drawn.** Carbon's single picker has an `Open` axis and also `Focus + Open` and `Active + Open` `State` values; Cloudscape has an `Open` axis; USWDS a `calendar` boolean; Elastic a `Dropdown calendar` boolean (the Carbon, Cloudscape, USWDS and Elastic kits, read 2026-12-22). Atlassian and PatternFly draw no open frame. figma-standard rule 57 picks a False/True `Open`.
- [contested] **Validation on `State` or its own axis.** Carbon puts `Error` and `Warning` on `State`; USWDS `error` and `success` on `state`; PatternFly `Invalid` on `State`; Elastic an `Invalid` boolean (the same kits, read 2026-12-22). figma-standard rule 57 departs: one `Validation` axis, `None` first.
- [required] The field's axes are the text input's, `Size → Has value → Validation → Disabled → State`, with `Open` beside them (figma-standard rules 1, 2 and 57); `Read-only` is a `State` value, as on the text input.
- [contested] **The day cell: today and selected on `State`, or apart.** Carbon's day item puts `Selected`, `Today` and `Disabled` on one `State` axis; Cloudscape adds `Range` and `Weekend` to it. Material 3 keeps a `Type` (`Today`, `Selected`) apart from `State`; Atlassian uses `isSelected` and `today` booleans (the Carbon, Cloudscape, Material 3 and Atlassian kits, read 2026-12-22). [checkbox: *In Figma*](checkbox.md#in-figma) keeps a selection beside `State`, which the cell can follow.
- [required] The open picker sets the nested calendar's state from its own properties and does not ask the designer to open the instance (figma-standard rule 7).

**Tokens**
- [required] The field, the popup surface, the day cells and the today marker are bound as figma-standard rules 24, 28 and 29 ask, the weekday labels and day numbers in text-role tokens.
- [required] A disabled or outside-month day's text meets the project's floor where it carries meaning (figma-standard rule 32); the selected day's fill and the today marker differ beyond colour (WCAG 1.4.1).
- [required] Hover, focus and selected cells bind their own state's tokens (figma-standard rule 48); component tokens, where the project has them, follow figma-standard rule 49.

**Check**
- *Script*: figma-components-audit runs the rules cited above on the field set and the day cell set; the contract lists `Open`, `Has value`, `Validation`, `Size` and `State=Read-only` for the parity report.
- *Judgement*: with the popup open, can a designer show a selected day, today and an unavailable day at once?

**Sources.** The Carbon, Atlassian, Cloudscape, Material 3, PatternFly, USWDS and Elastic kits, read 2026-12-22; Carbon's Code Connect files. Fluent 2's, Primer's and Codex's kits draw no date picker.

## Alignment with code

**Structure**
- [strong] Code ships the picker as one component over a field and a calendar. Carbon's `DatePicker` wraps one `DatePickerInput` for a single date and two for a range ([Carbon DatePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePicker/DatePicker.tsx)); React Aria's `DatePicker` holds a `Group` with a `DateInput` and a `Button`, and a `Popover` with a `Dialog` and a `Calendar` ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)); Fluent's `DatePicker` has `root`, `calendar` and `popupSurface` slots ([Fluent DatePicker types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/DatePicker.types.ts)).
- [moderate] Polaris ships the calendar alone, `DatePicker` with `month`, `year` and `selected` and no field ([Polaris source](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx)); Atlassian builds its field on its `Select` ([Atlassian source](https://unpkg.com/@atlaskit/datetime-picker@19.5.9/dist/es2019/components/date-picker.js)).

**Mapping**
- [required] Each Figma property maps to one attribute, prop or pseudo-class, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)). Carbon's names are from its Code Connect file ([DatePickerSingle.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/DatePicker/DatePickerSingle.figma.ts)):

  | Figma | Code |
  |---|---|
  | `Open=True` | `aria-expanded="true"` on the button; React Aria `isOpen` and `data-open`; Fluent `open` |
  | `Has value=True` | a `value` on the field |
  | `Validation=Error` | `aria-invalid="true"`; Carbon `invalid` with `invalidText` |
  | `Validation=Warning` | Carbon `warn` with `warnText` |
  | `Disabled=True` | `disabled` on the field and the button |
  | `State=Read-only` | `readonly` on the field; Carbon `readOnly` |
  | `State=Focus`, `Hover` | `:focus-visible`, `:hover`, set by the browser |
  | `Size` | Carbon `size` (`sm`, `md`, `lg`) |
  | `Label`, `Placeholder`, `Description` | the `label`; `placeholder`; the hint on `aria-describedby` (code-standard rule 15) |

**States**
- [moderate] React Aria sets the picker's states as data attributes: `data-open`, `data-focus-within`, `data-invalid`, `data-disabled`, `data-readonly` and `data-required` ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)). Its day cells take `data-selected`, `data-today`, `data-unavailable` and `data-outside-month` ([React Aria Calendar.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Calendar.tsx)).
- [moderate] Open is a state code reaches from a click or a key, and a prop sets it in React Aria and Fluent (`isOpen`, `defaultOpen`; `open`, `defaultOpen`). Carbon has no such prop, and its Code Connect leaves `Open` unmapped ([DatePickerSingle.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/DatePicker/DatePickerSingle.figma.ts)).

**Differences**
- [required] `Open` is a False/True property where Carbon's kit also writes `Focus + Open` and `Active + Open` as `State` values (figma-standard rule 57).
- [required] `Validation` is an axis of its own where Carbon's kit puts `Error` and `Warning` on `State` (figma-standard rule 57).
- [moderate] Carbon's `Skeleton` `State` value maps to a separate `DatePickerSkeleton` component in its Code Connect file ([DatePickerSingle.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/DatePicker/DatePickerSingle.figma.ts)); a loading placeholder is its own component, not a picker state.
- [weak] Carbon's kit splits simple, single and range pickers into separate sets, one Code Connect file each (the Carbon kit, read 2026-12-22; [Carbon Code Connect folder](https://github.com/carbon-design-system/carbon/tree/main/packages/react/code-connect/DatePicker)); code keeps one `DatePicker` with `datePickerType`.

**Check**
- *Script*: the component contract lists the field set and the day cell set beside the code's props; an `Open` with no `aria-expanded` or `isOpen`, or a `Validation` value with no prop, shows in the parity report (design-code-parity).
- *Judgement*: does the stylesheet read the open state from the button's `aria-expanded` or the root's `data-open`, rather than a class of its own?

**Sources.** Carbon, React Aria, Fluent, Polaris and Atlassian source and Carbon's Code Connect files as linked; figma-standard rule 57 for `Open` and `Validation`.

## In code

**Element**
- [contested] A native `input type="date"`, or a text field with a script-built calendar. The native input normalises to `yyyy-mm-dd` and its picker "varies based on the browser and operating system" ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date)). Carbon, React Aria, Cloudscape, Fluent, Atlassian and USWDS build their own on a text field (sources above). [accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set) sets the default; code-standard rules 8 and 20 keep the native field under any enhancement.
- [contested] **Typing on by default, or off.** Fluent's `allowTextInput` defaults to `false` ([Fluent DatePicker types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-datepicker-compat/library/src/components/DatePicker/DatePicker.types.ts)); Carbon's `DatePickerInput` is a text input with a `pattern` ([Carbon DatePickerInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePickerInput/DatePickerInput.tsx)), and [selection](../patterns/selection.md#date-and-time-entry) rules a calendar is never the only way in.

**Props**
- [strong] `value` and `onChange`, a first and last date, unavailable dates, the locale, the first weekday, the display format, `placeholder`, `disabled`, `readOnly` and an invalid state. Carbon: `minDate`, `maxDate`, `disable`, `locale`, `dateFormat`, `readOnly`, `invalid`; React Aria: `minValue`, `maxValue`, `isDateUnavailable`, `firstDayOfWeek`, `isReadOnly`, `isInvalid`; Cloudscape: `isDateEnabled`, `locale`, `startOfWeek`, `format`, `readOnly` (sources above).
- [moderate] Whether a pick closes the popup is a prop that defaults to closing: Carbon's `closeOnSelect`, React Aria's `shouldCloseOnSelect` (sources above).
- [weak] The value submits through a hidden native input where the field is segmented: React Aria renders `HiddenDateInput` with the `name` ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)).

**Check**
- *Script*: the parity loop compares the field, the open popup and each day cell with its frame (design-code-parity); a form test submits a typed date with scripts off.
- *Judgement*: does the submitted value stay `yyyy-mm-dd` whatever the shown format?

**Sources.** MDN, Carbon, React Aria, Cloudscape, Fluent, Atlassian and USWDS as linked.
