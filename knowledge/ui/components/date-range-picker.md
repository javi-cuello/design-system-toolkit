# Date range picker

A date range picker takes a start and an end date. They are typed in one field or two, picked on one calendar or two, or chosen from presets. This page owns what the range adds, in design, Figma and code. That is the two fields, picking the range, the presets, and checking that the end follows the start. Everything a single date shares is [date picker](date-picker.md): the field and its button, the popup, available dates, format and locale. What spans date entry stays in [selection: *Date and time entry*](../patterns/selection.md#date-and-time-entry). That covers two clicks for a range, dragging on touch, two months side by side, presets and the announced prompts. The grid and its keys are [calendars: *Semantics and keyboard*](../patterns/calendars.md#semantics-and-keyboard). Which presets a report offers, and its default period, are [reports: *Choosing the period*](../profiles/reports.md#choosing-the-period). Related: [segmented control](segmented-control.md), [radio](radio.md), [button](button.md).

```kb-facts
{
  "kind": "date-range-picker",
  "parts": [
    { "part": "picker", "element": null, "role": "group", "name": ["aria-labelledby"], "aria": ["aria-describedby", "aria-disabled"], "pseudo": [":focus-within"], "keys": [], "focus": [] },
    { "part": "start field", "element": "input[type=text]", "role": "textbox", "name": ["aria-label", "aria-labelledby", "label"], "aria": ["aria-describedby", "aria-invalid"], "pseudo": [":focus-visible", ":disabled", ":read-only", ":user-invalid"], "keys": ["Printable"], "focus": ["self"] },
    { "part": "end field", "element": "input[type=text]", "role": "textbox", "name": ["aria-label", "aria-labelledby", "label"], "aria": ["aria-describedby", "aria-invalid"], "pseudo": [":focus-visible", ":disabled", ":read-only", ":user-invalid"], "keys": ["Printable"], "focus": ["self"] },
    { "part": "calendar-button", "element": "button", "role": "button", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-haspopup=dialog", "aria-expanded"], "pseudo": [":focus-visible", ":disabled"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "popup", "element": null, "role": "dialog", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-modal"], "pseudo": [], "keys": ["Escape", "Tab", "Shift+Tab"], "focus": [] },
    { "part": "month", "element": "table", "role": "grid", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-multiselectable"], "pseudo": [], "keys": ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Shift+PageUp", "Shift+PageDown"], "focus": ["roving"] },
    { "part": "day", "element": "td", "role": "gridcell", "name": ["content", "aria-label"], "aria": ["aria-selected", "aria-current=date", "aria-disabled"], "pseudo": [":focus-visible"], "keys": ["Enter", "Space"], "focus": ["roving"] }
  ],
  "sources": ["https://www.w3.org/TR/wai-aria-1.2/#group", "https://www.w3.org/TR/wai-aria-1.2/#grid", "https://www.w3.org/TR/wai-aria-1.2/#aria-multiselectable", "https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateRangePicker.ts", "https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/calendar/useCalendarGrid.ts", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date"]
}
```

## Overview

**Use when / don't use**
- [strong] Use for a period with a start and an end: a booking, an event over several days, the period a report covers. Material names "Booking a flight" and "Reserving a hotel" ([MDC-Android date picker](https://github.com/material-components/material-components-android/blob/master/docs/components/DatePicker.md)). Polaris names "Analyze trends and data" and "Schedule an event" ([Polaris date range pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)). USWDS: "When users need to schedule or record an event" ([USWDS date range picker](https://designsystem.digital.gov/components/date-range-picker/)).
- [weak] Don't use where the weekday does not matter. USWDS: "If there's no benefit to knowing the day of the week for a date or range, consider memorable date fields" ([USWDS date range picker](https://designsystem.digital.gov/components/date-range-picker/)). Typed fields or a calendar is [selection](../patterns/selection.md#date-and-time-entry)'s choice.

**Anatomy**
- [strong] A label, a start and an end field, a calendar button, a hint or error line, and a popup with one or two months. Carbon's range picker holds a "Start date" and an "End date" input ([Carbon DatePickerRange.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/DatePicker/DatePickerRange.figma.ts)). React Aria's has a `start` and an `end` field slot, a button and a popover ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)). Polaris's popup has a preset list, "Since" and "Until" fields and two months ([Polaris date range pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)).
- [strong] The calendar marks the start, the end and the days between. Carbon's anatomy lists "Selected start date", "Day in range" and "End date hover and focus" ([Carbon date picker](https://carbondesignsystem.com/components/date-picker/usage/)). Material lists "In range active indicator" and "In range date" ([MDC-Android](https://github.com/material-components/material-components-android/blob/master/docs/components/DatePicker.md)). The PatternFly and USWDS kits draw start, middle and end cells (the PatternFly and USWDS kits, read 2026-12-22).
- [moderate] Some pickers add Apply and Cancel buttons under the calendar. The Cloudscape kit draws Clear, Cancel and Apply; Polaris's popup ends in Cancel and Apply (the Cloudscape kit, read 2026-12-22; [Polaris date range pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)).

## The two fields

**Use when / don't use**
- [contested] **Two fields in one group, two whole pickers, or a trigger.** React Aria groups both fields under one label and one button ([useDateRangePicker](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateRangePicker.ts)); Carbon pairs two inputs on one calendar (Carbon Code Connect above). USWDS joins two whole date pickers, each with its own calendar ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-date-range-picker/src/index.js)). PatternFly's demo and Elastic's `EuiDatePickerRange` do the same ([PatternFly DatePickerRange.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/demos/DatePicker/examples/DatePickerRange.tsx); [EUI date_picker_range.tsx](https://github.com/elastic/eui/blob/main/packages/eui/src/components/date_picker/date_picker_range.tsx)). Cloudscape and Polaris show one trigger, with the fields inside the popup (the Cloudscape kit, read 2026-12-22; Polaris pattern above).

**How**
- [strong] **Each field is named start or end, beside the group's label.** React Aria labels them "Start Date" and "End Date" ([React Aria datepicker strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/datepicker/en-US.json)). Carbon: "Range inputs should be properly labeled with a start and end label" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). PatternFly uses "Start date" and "End date" ([PatternFly DatePickerRange.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/demos/DatePicker/examples/DatePickerRange.tsx)); Polaris "Since" and "Until" (sources above).
- [moderate] **A word or mark stands between the fields.** PatternFly puts "to" between its two pickers ([PatternFly DatePickerRange.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/demos/DatePicker/examples/DatePickerRange.tsx)). Elastic's range takes a `delimiter` ([EUI date_picker_range.tsx](https://github.com/elastic/eui/blob/main/packages/eui/src/components/date_picker/date_picker_range.tsx)). React Aria reads a range aloud as "{startDate} to {endDate}" ([React Aria calendar strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/calendar/en-US.json)).
- [moderate] **A trigger shows the preset's name, or the two dates.** Polaris's button shows the preset's title, or both dates when custom ([Polaris date range pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)). Cloudscape's `absoluteFormat` sets how its trigger shows an absolute range ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/interfaces.ts)).
- [moderate] **Typing stays open in both fields.** USWDS: "Always allow a user to type in the date manually" ([USWDS date range picker](https://designsystem.digital.gov/components/date-range-picker/)). Carbon: "Manually type the start and end dates in the text field" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). The rule for any date is [selection](../patterns/selection.md#date-and-time-entry)'s.

**Cases**
- Two fields read only "Date" to a screen reader → name them `Start date` and `End date`, joined to the group's label.
- A report filter shows both full dates where a preset was picked → show the preset's name, `Last month`, as Polaris does.
- A hyphen between two dates reads as a minus sign → write "to" between them.

**Accessibility**
- [required] 1.3.1 and 4.1.2: each field's name says start or end, and the group carries the shared label. 2.4.6: the names describe each field's purpose.
- [required] Implementation: code-standard rule 15 (the format hint is each field's description), code-standard rule 20 (both fields type and submit without script).

**Build**
- [strong] Each date submits under its own name. React Aria has `startName` and `endName` ([React Aria types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts)). Carbon's, USWDS's and PatternFly's two inputs each carry one (sources above).
- [moderate] React Aria's root is `role="group"` with the shared label; each field takes `aria-labelledby` from it ([useDateRangePicker](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/datepicker/useDateRangePicker.ts)). USWDS wraps its two pickers in one `usa-date-range-picker` element ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-date-range-picker/src/index.js)).

Two native date fields in a `fieldset` with a `legend` are [calendar events: *Days off and unavailable days*](../patterns/calendar-events.md#days-off-and-unavailable-days), on [HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup).

**Check**
- *Script:* could assert each field's accessible name holds the group's label and "start" or "end", and that both submit under distinct names with scripts off.
- *Judgement:* Does a person hearing only the field's name know which end of the range it holds?

**Sources:** React Aria, Carbon, USWDS, PatternFly, Elastic, Polaris and Cloudscape as linked. How many pickers a range uses splits the systems.

## Picking the range on the calendar

**Use when / don't use**
- [moderate] **Two months where the screen allows, one where it does not.** Polaris shows two months only from `lgUp` ([Polaris date range pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)). Cloudscape drops to one grid on mobile, `isSingleGrid = useMobile()` ([Cloudscape index.tsx](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/index.tsx)). Material's full-screen range picker scrolls months vertically instead ([MDC-Android](https://github.com/material-components/material-components-android/blob/master/docs/components/DatePicker.md)).
- [weak] **A whole week or month in one pick.** Fluent's calendar takes a `dateRangeType` of `Day`, `Week`, `Month` or `WorkWeek` ([Fluent Calendar types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/components/Calendar/Calendar.types.ts)).

**How**
- [moderate] **After the first pick, the range follows the pointer or focus.** React Aria highlights from the first date to the focused one ([useRangeCalendarState](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/calendar/useRangeCalendarState.ts)). Carbon's anatomy names "End date hover and focus" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)).
- [moderate] **The keyboard picks both ends.** Carbon: arrow "to the start date", press `Enter`, then on a second date "press `Enter` again" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). React Aria's cells prompt "Click to start selecting date range", then "Click to finish" ([React Aria calendar strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/calendar/en-US.json)).
- [weak] **A second pick before the first becomes the start.** React Aria's `makeRange` swaps the two dates when the end is earlier ([useRangeCalendarState](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/calendar/useRangeCalendarState.ts)).
- [contested] **The end pick closes the popup, or Apply does.** Carbon: "Selecting a single date or the end date in a range. This will automatically close it" ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)). React Aria's `shouldCloseOnSelect` defaults to `true` ([useDateRangePickerState](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/useDateRangePickerState.ts)). Polaris: "merchants prefer to explicitly confirm their selection" ([Polaris pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)). Cloudscape's popup has Cancel and Apply ([Cloudscape dropdown.tsx](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/dropdown.tsx)). Elastic's `showUpdateButton` defaults to `true` ([EUI super_date_picker.tsx](https://github.com/elastic/eui/blob/main/packages/eui/src/components/date_picker/super_date_picker/super_date_picker.tsx)).
- [weak] **An unavailable day ends the range, unless allowed inside it.** React Aria stops the range at an unavailable date unless `allowsNonContiguousRanges` is set ([React Aria types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts)). Marking days unavailable is [date picker](date-picker.md#available-dates-format-and-locale).

**Cases**
- A hotel booking where the first click shows no sign it took → shade from the start to the hovered day.
- A two-month popup squeezed onto a phone → show one month, as Cloudscape and Polaris do.
- A range across a closed weekend is refused with no reason → say why, or allow it where a booking may span closed days.

**Accessibility**
- [required] 1.4.1 and figma-standard rule 61: start, end and in-range days differ by more than colour.
- [required] 4.1.2: each day exposes whether it is in the range. 2.1.1: both ends can be picked from the keyboard.
- [required] Implementation: code-standard rule 66 (one ring in the grid).

The grid's Tab stop and keys are [calendars: *Semantics and keyboard*](../patterns/calendars.md#semantics-and-keyboard).

**Build**
- [weak] React Aria sets `aria-multiselectable` on a range grid and `aria-selected` on every day in the range ([useCalendarGrid](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/calendar/useCalendarGrid.ts); [useRangeCalendarState](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/calendar/useRangeCalendarState.ts)). The attribute is WAI-ARIA 1.2's [`aria-multiselectable`](https://www.w3.org/TR/wai-aria-1.2/#aria-multiselectable).
- [moderate] The ends are styled from attributes, not classes of their own. React Aria sets `data-selection-start` and `data-selection-end` ([React Aria Calendar.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Calendar.tsx)); USWDS adds range-start and range-end classes ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-date-range-picker/src/index.js)).

**Check**
- *Script:* could pick two days by keyboard and assert both fields fill and the days between carry `aria-selected`. The ends differ from the middle beyond colour.
- *Judgement:* After the first click, can a person see that the picker waits for the end?

**Sources:** Carbon, React Aria, Polaris, Cloudscape, Material, Elastic, Fluent and USWDS as linked. Whether the end pick commits splits the systems.

## Presets

**Use when / don't use**
- [strong] Offer presets where a range is often a named period, as in a report. Polaris: "The list provides quick access to common options" ([Polaris pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)). Elastic's `commonlyUsedRanges` default to "Today", "This week" and others ([EUI time_options.tsx](https://github.com/elastic/eui/blob/main/packages/eui/src/components/date_picker/super_date_picker/time_options.tsx)). Cloudscape's `relativeOptions` are "shown as suggestions" ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/interfaces.ts)).

**How**
- [contested] **Beside the calendar, or in a mode of their own.** Polaris lists presets beside its two months ([Polaris pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)). Cloudscape splits relative and absolute ranges with a segmented control; its `rangeSelectorMode` defaults to both ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/interfaces.ts); the Cloudscape kit, read 2026-12-22). Elastic keeps them in a separate quick-select menu (EUI source above).
- [weak] **Dates that match no preset are a custom range.** Polaris's example names the range "Custom" when no preset's dates match ([Polaris pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)). That a preset moves with today is [reports](../profiles/reports.md#choosing-the-period).
- [weak] **The product's own dates go first.** Polaris: "Pin any relevant, merchant-specific dates to the top of the option list" ([Polaris pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)).

Which presets to offer, and which is the default, are [reports: *Choosing the period*](../profiles/reports.md#choosing-the-period).

**Cases**
- A dashboard filter with only a calendar, where every visit picks last month by hand → add `Last month` as a preset.
- A preset list still marks `Last 7 days` after the person edits the end date → mark "Custom".

**Accessibility**
- [required] 4.1.2: the preset list has a name and exposes the chosen preset. 2.1.1: it is reached and chosen from the keyboard.

**Build**
- [moderate] The presets are a single-choice control. Cloudscape's are a radio group (the Cloudscape kit, read 2026-12-22). Polaris's are an `OptionList`, swapped for a `Select` on narrow screens ([Polaris pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)).

Their markup is [radio](radio.md) or [select](select.md).

**Check**
- *Script:* could choose each preset and assert both fields show its dates. Editing a field then marks the custom choice.
- *Judgement:* Do the presets match the periods people in this product ask for?

**Sources:** Polaris, Elastic and Cloudscape as linked. Where presets sit splits the systems.

## Validating start and end

**Use when / don't use**
- [strong] Check that the end does not come before the start, and say so in text. React Aria: "Start date must be before end date." ([React Aria stately strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/intl/datepicker/en-US.json)). PatternFly: 'The "to" date must be after the "from" date' ([PatternFly DatePickerRange.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/demos/DatePicker/examples/DatePickerRange.tsx)). Cloudscape's `isValidRange` returns a message shown in the popup ([Cloudscape dropdown.tsx](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/dropdown.tsx)).

**How**
- [moderate] **The start bounds the end, and the end the start.** USWDS sets the end's minimum to the start, and the start's maximum to the end ([USWDS source](https://github.com/uswds/uswds/blob/develop/packages/usa-date-range-picker/src/index.js)). PatternFly passes `rangeStart` to its end picker ([PatternFly DatePickerRange.tsx](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/demos/DatePicker/examples/DatePickerRange.tsx)).
- [weak] **The end waits for the start.** PatternFly disables its end picker until the start is a valid date (same source).
- [weak] **A typed start after the end collapses the range to one day.** Polaris's example sets both ends to the new date. It adds: "If a merchant enters a nonexistent date, revert to the previously selected date" ([Polaris pattern](https://github.com/Shopify/polaris-react-archive/blob/main/polaris.shopify.com/content/patterns/date-picking/variants/date-range.mdx)).
- [weak] **A disabled end explains itself.** USWDS: "If a start or end date cannot be entered, explain why" ([USWDS date range picker](https://designsystem.digital.gov/components/date-range-picker/)).

A first and last date for both ends, and typed dates outside them, are [date picker: *Available dates, format and locale*](date-picker.md#available-dates-format-and-locale).

**Cases**
- A start of 10 March and an end of 3 March submit → show `End date must be after start date` on the end field.
- An end picker greyed out with no reason → say `Enter a start date first`.

**Accessibility**
- [required] 3.3.1 and 3.3.3: the error is text naming which date is wrong and how to fix it.
- [required] 1.3.1: the error is tied to its field (code-standard rule 15). 4.1.2: that field is marked invalid.

**Build**
- [required] With native date fields, a script sets the end's `min` to the start's value, as USWDS does ([MDN `input type="date"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date)). The server checks the order again (code-standard rule 20).
- [moderate] `aria-invalid="true"` goes on the field in error. Carbon's `invalid` and `invalidText` are set per input ([Carbon DatePicker source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DatePicker/DatePicker.tsx)); React Aria marks the whole group invalid ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)).

**Check**
- *Script:* could type an end before the start and assert a text error and `aria-invalid` on the end field. With scripts off, the server refuses it.
- *Judgement:* Does the error say which date to change?

**Sources:** React Aria, PatternFly, Cloudscape, USWDS, Polaris, Carbon and MDN as linked.

## In Figma

**Layers**
- [required] Auto layout throughout: `Label`, a `Fields` row (start, separator, end), then `Description` or `Error message` (figma-standard rules 10 and 33). Each field is the single picker's field ([date picker: *In Figma*](date-picker.md#in-figma)).
- [moderate] The fields are instances of the single-date field. Carbon's range set nests two single-date fields in `Start + end date`, with no separator. Material 3's range input nests two `Text fields` (the Carbon and Material 3 kits, read 2026-12-22).
- [contested] **One month or two in the open frame.** Carbon's range set shows one month. Cloudscape's absolute mode shows two `Calendar (Atom)` instances, with Clear, Cancel and Apply. Material 3's full-screen range scrolls a list of months (the Carbon, Cloudscape and Material 3 kits, read 2026-12-22).
- [contested] **The range band: the cell's fill, or a layer of its own.** Carbon, Cloudscape and PatternFly fill the cell. Material 3 draws `Range highlight start`, `middle` and `end` layers behind the cell (the same kits, read 2026-12-22).

**Properties**
- [required] `Label`, `Start value`, `End value`, `Description` and `Error message` are text properties, the optional ones behind `Show …` booleans (figma-standard rules 5, 21 and 37).
- [weak] Carbon's range set exposes no properties of its own. Material 3's range input has `Headline (plural)` and `Show clear button` (the Carbon and Material 3 kits, read 2026-12-22).

**Variants and states**
- [contested] **How the day cell marks a range.** Carbon puts `Day in range` and `End range hover` on one `State` axis. Cloudscape crosses a `State` value `Range` with `Position` (`Start`, `End`, `Middle`). PatternFly has a `Type` axis (`Date range start`, `Date range end`, `Date range - middle`) beside `State`. USWDS uses `range-start`, `range-within` and `range-end` statuses. Material 3 uses `Start range` and `End range` booleans with a `Selected (Middle)` type (the Carbon, Cloudscape, PatternFly, USWDS and Material 3 kits, read 2026-12-22).
- [contested] **How the open frame is drawn.** Carbon's range set has `Open` on `State`. Cloudscape has an `Open` axis and a `Mode` (`Any`, `Relative`, `Absolute`) (the Carbon and Cloudscape kits, read 2026-12-22). figma-standard rule 57 departs: a False/True `Open`.
- [required] The axes follow the single picker's: `Size → Has value → Validation → Disabled → State`, plus `Open` (figma-standard rules 1 and 57). The open picker sets its months' and cells' states from its own properties (figma-standard rule 7).

**Tokens**
- [required] The band and the ends are bound as figma-standard rules 28 and 29 ask, and differ beyond colour (figma-standard rule 61). Hover, focus and range cells bind their own state's tokens (figma-standard rule 48).
- [strong] The kits bind the ends to the selected colour and the band to a lighter fill. Carbon: `Button/button-primary` and `Miscellaneous/highlight`. Cloudscape: `background/control/checked` and `background/dropdown/item/selected`. Material 3: `Schemes/Primary` and `Schemes/Secondary Container` (the kits, read 2026-12-22).

**Check**
- *Script*: figma-components-audit runs the rules cited above on the range set and the day cell set. The contract lists `Open`, `Validation` and the range values.
- *Judgement*: with the popup open, can a designer show a start, an end, the days between and today at once?

**Sources.** The Carbon, Cloudscape, Material 3, PatternFly and USWDS kits, read 2026-12-22. The Atlassian, Fluent 2, Primer and Elastic kits draw no range picker; USWDS draws range cells but no range set. The Codex kit was not read.

## Alignment with code

**Structure**
- [strong] Code ships the range as one component over two fields. Carbon: one `DatePicker` with `datePickerType="range"` and two `DatePickerInput`s ([Carbon DatePickerRange.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/DatePicker/DatePickerRange.figma.ts)). React Aria: `DateRangePicker` with `start` and `end` `DateInput` slots, a `Button`, and a `RangeCalendar` in a `Popover` ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)). Elastic: `EuiDatePickerRange` with `startDateControl` and `endDateControl` ([EUI date_picker_range.tsx](https://github.com/elastic/eui/blob/main/packages/eui/src/components/date_picker/date_picker_range.tsx)).
- [moderate] Cloudscape ships one `DateRangePicker` whose fields live in its dropdown ([Cloudscape index.tsx](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/index.tsx)). Polaris ships the calendar alone, `DatePicker` with `allowRange` and `multiMonth` ([Polaris DatePicker source](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx)).

**Mapping**
- [required] Each Figma property maps to one attribute, prop or pseudo-class, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)). The single picker's rows are [date picker: *Alignment with code*](date-picker.md#alignment-with-code); the range adds these:

  | Figma | Code |
  |---|---|
  | `Start value`, `End value` | the two fields' values; React Aria `value.start`, `value.end` |
  | Day cell, range start or end | React Aria `data-selection-start`, `data-selection-end` |
  | Day cell, in range | `aria-selected="true"`; React Aria `data-selected` |
  | `Validation=Error` on one field | `aria-invalid="true"` on that field; Carbon `invalid` on its `DatePickerInput` |
  | Cloudscape `Mode` | Cloudscape `rangeSelectorMode` |

**States**
- [moderate] React Aria sets the picker's states as data attributes, as on the single picker: `data-open`, `data-invalid`, `data-disabled` and others ([React Aria DatePicker.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/DatePicker.tsx)). Its range cells add `data-selection-start` and `data-selection-end` ([React Aria Calendar.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Calendar.tsx)).
- [moderate] A hovered range is a state code reaches from the pointer or focus, and no prop sets it. React Aria derives it from the first pick and the focused date ([useRangeCalendarState](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/calendar/useRangeCalendarState.ts)). Carbon's kit draws it as `End range hover` (the Carbon kit, read 2026-12-22).

**Differences**
- [weak] Carbon's range Code Connect reads one nested field and writes the same `invalid`, `warn` and `disabled` on both inputs ([Carbon DatePickerRange.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/DatePicker/DatePickerRange.figma.ts)). An error on the end alone does not map.
- [required] `Open` is a False/True property where Carbon's kit writes `Open` as a `State` value (figma-standard rule 57).

**Check**
- *Script*: the contract lists the cell's range values beside the code's attributes. A value with no attribute shows in the parity report (design-code-parity).
- *Judgement*: can an error be shown on the end field alone, in Figma and in code?

**Sources.** Carbon, React Aria, Elastic, Cloudscape and Polaris source and Carbon's Code Connect file as linked; figma-standard rule 57.

## In code

**Element**
- [contested] Two native `input type="date"` fields, or text fields with a script-built calendar. The native input submits `yyyy-mm-dd` and takes `min` and `max` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date)); HTML has no range input for dates. Carbon, React Aria, USWDS, PatternFly, Elastic and Cloudscape build their own (sources above). [accessibility: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set) sets the default.

**Props**
- [strong] A value with a start and an end, a name for each, a first and last date, unavailable dates and an invalid state. React Aria: `value`, `startName`, `endName`, `minValue`, `maxValue`, `isDateUnavailable`, `isInvalid` ([React Aria types](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/datepicker/types.ts)). Cloudscape: `value` with `startDate` and `endDate`, `isDateEnabled`, `isValidRange` ([Cloudscape interfaces](https://github.com/cloudscape-design/components/blob/main/src/date-range-picker/interfaces.ts)). USWDS: `data-min-date` and `data-max-date` on the wrapper ([USWDS date range picker](https://designsystem.digital.gov/components/date-range-picker/)).
- [moderate] Presets are a prop: Elastic's `commonlyUsedRanges`, Cloudscape's `relativeOptions` (sources above).
- [weak] Two months is a prop: Polaris's `multiMonth` ([Polaris DatePicker source](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx)). The month count as a setting is [selection](../patterns/selection.md#date-and-time-entry).

**Check**
- *Script*: the parity loop compares the fields, the popup and each range cell with its frame (design-code-parity). A form test submits two dates without script.
- *Judgement*: does each date reach the server under its own name, in `yyyy-mm-dd`?

**Sources.** MDN, React Aria, Cloudscape, USWDS, Elastic and Polaris as linked.
