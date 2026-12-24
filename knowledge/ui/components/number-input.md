# Number input

A number input takes a quantity a person may also step up or down: a count, a page to jump to, a font size, a number of seats. This page owns the number input (number field, spin button) as a component, and with it the `spinbutton` role and its [APG pattern](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/), which [time picker](time-picker.md)'s segments also take, in design, in Figma and in code: when it beats a plain text input, its steppers and keys, range, step and default, units and locale, and its states. The field it shares with every input stays in [text input](text-input.md): label, hint, error, affixes, read-only and value text. What spans form fields stays in [`../patterns/forms.md`](../patterns/forms.md): [field widths](../patterns/forms.md#field-widths), [input types](../patterns/forms.md#input-types-and-autocomplete-attributes), [validation timing](../patterns/forms.md#validation-timing) and [error messages](../patterns/forms.md#error-messages-and-the-error-summary). Related: [slider](slider.md), [segmented control](segmented-control.md), [select](select.md).

```kb-facts
{
  "kind": "number-input",
  "parts": [
    { "part": "number-input", "element": "input", "role": "spinbutton", "name": ["label", "aria-labelledby", "aria-label"], "aria": ["aria-describedby", "aria-invalid", "aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-valuetext"], "pseudo": [":hover", ":focus-visible", ":disabled", ":read-only", ":user-invalid", ":out-of-range"], "keys": ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", "Printable"], "focus": ["self"] },
    { "part": "step-button", "element": "button[type=button]", "role": "button", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-controls"], "pseudo": [":hover", ":active", ":disabled"], "keys": [], "focus": [] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/", "https://www.w3.org/TR/wai-aria-1.2/#spinbutton", "https://www.w3.org/TR/html-aam-1.0/#el-input-number", "https://html.spec.whatwg.org/multipage/input.html#number-state-(type=number)", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number"]
}
```

## Overview

**Use when / don't use**
- [contested] A number input for a quantity where stepping by a small amount helps; otherwise a [text input](text-input.md) with `inputmode`. The split and its sources are [number input or text input](#number-input-or-text-input).
- [moderate] A slider where the place in a range matters more than the exact value; a slider paired with a number input where both matter ([slider](slider.md)). Carbon sends "large value changes" to a slider ([Carbon number input](https://carbondesignsystem.com/components/number-input/usage/)); Fluent sends imprecise values there too ([Fluent 2 spin button](https://fluent2.microsoft.design/components/web/react/core/spin/usage)).
- [weak] A number input is its own component, not a text input variant: it adds steppers, a role and keys a text input lacks. Carbon, Fluent 2, React Aria, Ant and PatternFly each ship it apart; Polaris and Cloudscape fold it into their text input's `type` ([Polaris TextField source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/TextField/TextField.tsx), [Cloudscape input interfaces](https://github.com/cloudscape-design/components/blob/main/src/input/interfaces.ts)).

**Anatomy**
- [strong] The text field and two step buttons, one to increase and one to decrease, the APG's three parts ([APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/)). Carbon's anatomy adds the label, helper text, status icon and error text the [text input](text-input.md) owns ([Carbon number input](https://carbondesignsystem.com/components/number-input/usage/)).
- [contested] Where the steppers sit differs. Carbon puts decrement then increment side by side at the trailing end ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx)). Fluent 2 stacks increase above decrease (the Fluent 2 kit, read 2026-12-22). PatternFly puts minus before the field and plus after it ([PatternFly NumberInput source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/NumberInput/NumberInput.tsx)).
- [moderate] The field is narrow, sized to the longest value it takes ([forms: *Field widths*](../patterns/forms.md#field-widths)).
- [required] Focus shows on the text field, which keeps it while a stepper is pressed ([APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/): "Focus remains on the text field during operation"; figma-standard rule 39).

## Number input or text input

**Use when / don't use**
- [contested] Use a number input when a spin interface makes sense for the value. The HTML standard's test: "consider whether it would make sense for the input control to have a spinbox interface" ([HTML: Number state](https://html.spec.whatwg.org/multipage/input.html#number-state-(type=number))). MDN: "especially when spinbutton incrementing and decrementing are helpful" ([MDN `input type="number"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number)).
- [contested] GOV.UK ships no number input: "Do not use `<input type="number">` unless your user research shows that there's a need for it". Its reasons are scroll-wheel increments and "no explicit feedback" on wrong input ([GOV.UK text input](https://design-system.service.gov.uk/components/text-input/)). Carbon, Fluent 2, React Aria, Ant and PatternFly ship one.
- [strong] Don't use for a number that is an identifier: card numbers, postal codes, account numbers. The HTML standard, MDN and GOV.UK each name these ([HTML: Number state](https://html.spec.whatwg.org/multipage/input.html#number-state-(type=number)); [forms: *Input types*](../patterns/forms.md#input-types-and-autocomplete-attributes)).
- [moderate] Don't use for a wide range where the exact value matters, nor for continuous measures. Carbon: "avoid number input for continuous variables such as prices, distances, lengths, or human heights" ([Carbon number input](https://carbondesignsystem.com/components/number-input/usage/)).
- [moderate] Don't use for fewer than three values: Fluent 2 sends those, and very large ranges, to an input ([Fluent 2 spin button](https://fluent2.microsoft.design/components/web/react/core/spin/usage)). Two or three named choices are a [segmented control](segmented-control.md) or radios.
- [weak] Primer, Material 3, USWDS and GOV.UK ship no number component (their React, web and package sources, read 2026-12-22). The Atlassian, Primer, Material 3, USWDS and Codex kits draw none (read 2026-12-22).

**How**
- [moderate] Whatever the element, the on-screen keyboard is set with `inputmode` ([forms: *Input types*](../patterns/forms.md#input-types-and-autocomplete-attributes)). Carbon defaults `inputMode` to `decimal` ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx)).
- [strong] A value that can be negative needs a keyboard with a minus key. GOV.UK: "Some devices do not allow users to enter negative values using the on-screen keypad" ([GOV.UK text input](https://design-system.service.gov.uk/components/text-input/)).
- [moderate] React Aria picks `inputmode` per platform for that reason: on iPhone `text` when negatives are allowed; on Android `numeric`, since "decimal does not have a minus key" ([React Aria useNumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/numberfield/useNumberField.ts)).

**Cases**
- A `Postcode` field built as a number input → a text input; it is an identifier, and leading zeros vanish.
- A quantity field in a basket, 1 to 10 → a number input with `min="1"`, `max="10"`, default 1.
- A price field with a spinner → a text input with `inputmode="decimal"` and a currency prefix; Carbon names prices as unsuited.
- A temperature offset from −10 to 10 on a phone → check the keyboard shows a minus key, or use `inputmode="text"`.

**Accessibility**
- [required] WCAG 1.3.5 does not cover quantities, but 3.3.2 Labels or Instructions does: the range and unit are stated in the label or hint, not only enforced.
- [required] The keyboard is the whole interface: typing a value always works, and the steppers are a shortcut ([APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/)).

**Build**
- [required] The field around the input is the [text input](text-input.md)'s; label and hint follow code-standard rule 15.
- [moderate] `type="number"` gives a native spin button with the `spinbutton` role ([HTML-AAM](https://www.w3.org/TR/html-aam-1.0/#el-input-number)). A text input with `inputmode` gives none, and its steppers are scripted.

**Check**
- *Script:* could flag a number input whose label names a code or postcode. It could flag one with no `min` or `max` where the hint states a range.
- *Judgement:* would stepping by one ever help here, or is this a value the person always types?

**Sources:** the HTML standard and MDN for the spinbox test; GOV.UK against the element; Carbon and Fluent 2 for ranges; React Aria for mobile keyboards.

## Steppers and keyboard

**What good looks like**
- [strong] Arrow Up and Down step by one step; Home and End go to the minimum and maximum where they exist; Page Up and Down take a larger step, optionally ([APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/)).
- [strong] The step buttons stay out of the Tab order. WAI-ARIA: "the increment and decrement button elements are NOT included in the primary navigation ring" ([WAI-ARIA 1.2 spinbutton](https://www.w3.org/TR/wai-aria-1.2/#spinbutton)).
- [moderate] At the minimum the decrease button is disabled, at the maximum the increase button; the text field stays enabled ([Fluent 2 spin button](https://fluent2.microsoft.design/components/web/react/core/spin/usage)). React Aria and PatternFly do the same in code (sources below).

**How**
- [strong] Step buttons are `button type="button"` with `tabindex="-1"` in Carbon, Fluent 2 and React Aria ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx), [Fluent 2 useSpinButton](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-spinbutton/library/src/components/SpinButton/useSpinButton.tsx), [React Aria useNumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/numberfield/useNumberField.ts)). PatternFly leaves them in the Tab order ([PatternFly NumberInput source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/NumberInput/NumberInput.tsx)).
- [strong] Each step button has a name (code-standard rule 18). Carbon defaults to `Increment number` and `Decrement number`. Fluent 2 uses `Increment value` and `Decrement value`, React Aria `Increase` and `Decrease` plus the field's label, PatternFly "Plus" and "Minus" (sources above).
- [moderate] A press keeps focus in the field: React Aria sets `preventFocusOnPress` and `aria-controls` on each button ([React Aria useNumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/numberfield/useNumberField.ts)).
- [moderate] The scroll wheel changes the value only while the field has focus, if at all. React Aria reads the wheel only when focus is within, with `isWheelDisabled` to turn it off; Carbon has `disableWheel`, default `false` ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx)). GOV.UK and MDN name the accidental change as the risk (sources above).
- [weak] Enter commits a typed value and Escape reverts it in Fluent 2 ([Fluent 2 useSpinButton](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-spinbutton/library/src/components/SpinButton/useSpinButton.tsx)).
- [moderate] A larger step for Page Up and Down is Fluent 2's `stepPage` and Polaris's `largeStep` ([Fluent 2 SpinButton types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-spinbutton/library/src/components/SpinButton/SpinButton.types.ts), [Polaris TextField source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/TextField/TextField.tsx)).

**Cases**
- Tab from the field lands on the "+" button, then on the next field → take both buttons out of the Tab order; the arrows already step.
- A page scrolls past a focused quantity field and the quantity changes → limit the wheel to a focused field, or turn it off.
- "−" still looks active at the minimum and does nothing → disable it at the limit.
- An icon-only "+" announced as "button" → name it with the field: `Increase quantity`.

**Accessibility**
- [required] 4.1.2: the value, minimum and maximum are exposed, natively or with `aria-valuenow`, `aria-valuemin` and `aria-valuemax` ([APG spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/)).
- [required] 2.5.8 Target Size applies to each step button; figma-standard rule 26 asks 24 by 24 at AA. Fluent 2's stepper is 24 by 16 (the Fluent 2 kit, read 2026-12-22).
- [required] 2.1.1: every stepper action is also a key; typing the value is always possible.

**Build**
- [required] Native `type="number"` exposes the `spinbutton` role ([HTML-AAM](https://www.w3.org/TR/html-aam-1.0/#el-input-number)); its stepping interface is the browser's, which the HTML standard leaves undefined. A scripted spin button adds the APG keys itself ([React Aria useSpinButton](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/spinbutton/useSpinButton.ts)).
- [required] A disabled step button is the button's own `disabled` (code-standard rule 62).

**Check**
- *Script:* could Tab through the field and fail if a step button takes focus, and press Home and End to check the limits.
- *Judgement:* does a stepper press leave focus, and the caret, in the field?

**Sources:** the APG and WAI-ARIA 1.2 for the keys and the Tab order; Carbon, Fluent 2, React Aria, Polaris and PatternFly source as linked.

## Range, step and default value

**What good looks like**
- [moderate] A minimum and maximum where the value has them, a step that fits the task, and a default. Carbon: "Numeric input should always have a default", usually 1, sometimes 0 ([Carbon number input](https://carbondesignsystem.com/components/number-input/usage/)).
- [moderate] "The increments should be reasonable", with a larger step for large ranges ([Fluent 2 spin button](https://fluent2.microsoft.design/components/web/react/core/spin/usage)).

**How**
- [required] The native step is 1, so "1.1" fails validation; `step="any"` allows any decimal ([MDN `input type="number"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number)). Steps count from `min`, else the value, else 0 (same source).
- [moderate] Elastic's field defaults `step` to `any` ([Elastic EuiFieldNumber source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/form/field_number/field_number.tsx)); Carbon defaults it to 1 ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx)).
- [contested] What happens to a typed value out of range or off step differs. React Spectrum's `commitBehavior` `snap` clamps and snaps on blur; `validate` leaves it and flags it ([React Spectrum NumberField](https://react-spectrum.adobe.com/NumberField)). Native `type="number"` flags it as `:out-of-range` or a step mismatch.
- [required] An out-of-range value is an error stated in words, under the rules of [forms: *Validation timing*](../patterns/forms.md#validation-timing) and [error messages](../patterns/forms.md#error-messages-and-the-error-summary).
- [moderate] Carbon's `allowEmpty` decides whether an empty field is valid ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx)).

**Cases**
- A typed 150 in a 1–100 field silently becomes 100 → say so, or flag 150 and keep it; never change it unseen.
- A weight field rejects 2.5 → set `step="any"` or `step="0.1"`.
- A seats field starts empty and the form fails on submit → default to 1.

**Accessibility**
- [required] 3.3.1 Error Identification: an out-of-range value is named in text. 3.3.2: the limits are stated before the person types.

**Build**
- [required] `min`, `max` and `step` on the native input; a scripted one sets `aria-valuemin` and `aria-valuemax` ([WAI-ARIA 1.2 spinbutton](https://www.w3.org/TR/wai-aria-1.2/#spinbutton)).
- [moderate] Native `type="number"` sets its value to the empty string when the text is not a number ([HTML: Number state](https://html.spec.whatwg.org/multipage/input.html#number-state-(type=number))). A script or server never sees what was typed, so its message cannot quote it.

**Check**
- *Script:* could type a value past each limit and off the step, then read the error text and the submitted value.
- *Judgement:* is the default the value most people want?

**Sources:** MDN and the HTML standard for step and sanitisation; Carbon, Fluent 2, Elastic and React Spectrum as linked.

## Units and formatting

**Use when / don't use**
- [moderate] A unit is shown wherever the value means nothing without it ("kg", "px", "%").

**How**
- [contested] Where the unit goes differs. Fluent 2: "include it in the placeholder text by default", as "0 cm" ([Fluent 2 spin button](https://fluent2.microsoft.design/components/web/react/core/spin/usage)). PatternFly sets a `unit` beside the field ([PatternFly NumberInput source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/NumberInput/NumberInput.tsx)). A placeholder vanishes on input ([text input: *Placeholder text*](text-input.md#placeholder-text)); a suffix stays ([text input: *Prefixes, suffixes and icons*](text-input.md#prefixes-suffixes-and-icons)).
- [moderate] A formatted value ("$1.00", "12 pt") is shown in the field and announced as `aria-valuetext`. Fluent 2's `displayValue` does both ([Fluent 2 SpinButton types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-spinbutton/library/src/components/SpinButton/SpinButton.types.ts)).
- [moderate] Native `type="number"` cannot hold "$" or a unit; React Aria uses a text input for that reason ([React Aria useNumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/numberfield/useNumberField.ts): "Can't use type="number" because then we can't have things like $ in the field").
- [moderate] The value follows the person's locale: grouping, decimal mark and numbering system. The HTML standard lets the browser localise them; React Spectrum's `formatOptions` also limits what can be typed ([HTML: Number state](https://html.spec.whatwg.org/multipage/input.html#number-state-(type=number)), [React Spectrum NumberField](https://react-spectrum.adobe.com/NumberField)). Formatting itself is [i18n: *Numbers*](../../code/i18n.md#numbers-dates-plurals-and-lists).
- [weak] Carbon's `type="text"` mode, with `locale` and `formatOptions`, is marked experimental ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx)).

**Cases**
- A font-size field shows "12" with "pt" only in the placeholder → once typed, the unit is gone; put it in a suffix.
- A German user types "1,5" into a field that reads "1.5" → parse and show the locale's decimal mark.

**Accessibility**
- [required] 1.3.1: a visible unit is in the accessible name or description, or in `aria-valuetext`; a suffix outside the label is not announced.

**Build**
- [required] A suffix unit is tied to the input with `aria-describedby` (code-standard rule 15), as [text input: *Prefixes, suffixes and icons*](text-input.md#prefixes-suffixes-and-icons) builds it.

**Check**
- *Script:* could switch the page's locale and read the field's shown value and its `aria-valuetext`.
- *Judgement:* does the unit survive typing, and is it heard?

**Sources:** Fluent 2 and PatternFly for the unit; React Aria and React Spectrum for formatting and why they leave `type="number"`; the HTML standard for localisation.

## In Figma

**Layers**
- [required] One set holds the field and its control (figma-standard rule 54): the [text input](text-input.md#in-figma)'s `Label`, `Description` and `Error message`, then the field row. The row holds `Value`, then `Decrement` and `Increment`, each an instance of a private step-button set.
- [moderate] The Carbon kit draws it so: label, a private `_Number input base` holding the value and two `_Number input action item` instances, then helper text. The Fluent 2 kit nests two `.Spin button stepper` instances in a `Stepper container` (read 2026-12-22).
- [required] Each layer is named for its role, the same in every variant (figma-standard rule 10). The steppers' order comes from auto layout, so it mirrors where the project mirrors (figma-standard rule 50).

**Properties**
- [required] `Label`, `Value`, `Description` and `Error message` are text properties in the code's words (figma-standard rules 21 and 37). Carbon's kit adds `Warning text`.
- [moderate] `Show steppers` hides the step buttons where the code can: Carbon `hideSteppers`, React Aria `hideStepper`, Ant `controls` ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx), [React Spectrum NumberField](https://react-spectrum.adobe.com/NumberField), [Ant InputNumber source](https://github.com/ant-design/ant-design/blob/master/components/input-number/index.tsx)). The Carbon kit has no such property.
- [weak] A unit is a `Suffix`, as on the text input. The PatternFly kit has `Unit` with a `Left unit` or `Right unit` (read 2026-12-22).

**Variants and states**
- [required] Axes in the order `Size → Validation → Disabled → State` (figma-standard rules 1 to 4 and 57).
- [moderate] `State` runs `Rest → Focus → Hover`, then `Read-only`, as on the [text input](text-input.md#in-figma). The Carbon kit's `Default` set has no Hover; its Fluid set does (the Carbon kit, read 2026-12-22).
- [required] The step-button set carries its own `State`, with Press, and a `Disabled` axis (figma-standard rules 1 and 4). The Carbon kit draws `Enabled`, `Hover`, `Focus`, `Active` and `Disabled`; the Fluent 2 kit `Rest`, `Hover`, `Pressed` and `Disabled` (read 2026-12-22).
- [weak] A stepper disabled at a limit is set by the field, which owns its parts' state (figma-standard rule 7). No kit read draws a field at its minimum.
- [required] Sizes follow figma-standard rule 6. Carbon's kit has `Large`, `Medium`, `Small` and `Extra small`; Fluent 2's `Medium` and `Small`.

**Tokens**
- [required] Bindings follow figma-standard rules 24, 28 and 29; state variants follow figma-standard rule 48.
- [weak] The Carbon kit binds the value to its `Code 01` type tokens, a monospace face (the Carbon kit, read 2026-12-22). Value text in general is [text input: *Value text*](text-input.md#value-text-style-size-and-weight).
- [required] The step buttons' icons and borders meet WCAG 1.4.11 against the field in every mode.

**Check**
- *Script*: figma-components-audit runs the rules cited above; the contract lists `Size`, `Validation`, `Disabled` and `Show steppers` for the parity report.
- *Judgement*: is each step button at least the target size, and does the decrease button read as unavailable at the minimum?

**Sources.** The Carbon, Fluent 2, Elastic and PatternFly kits, read 2026-12-22; Carbon, React Aria and Ant source for the stepper props.

## Alignment with code

**Structure**
- [moderate] Code builds a group holding the input and two buttons. React Aria composes `Group`, `Input` and `Button` slots `increment` and `decrement` ([React Aria Components NumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/NumberField.tsx)). Fluent 2 has `root`, `input`, `incrementButton` and `decrementButton` slots ([Fluent 2 SpinButton types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-spinbutton/library/src/components/SpinButton/SpinButton.types.ts)).
- [moderate] Some systems draw no steppers. Elastic's `EuiFieldNumber` renders a bare `input type="number"`, and its kit draws none ([Elastic EuiFieldNumber source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/form/field_number/field_number.tsx); the Elastic kit, read 2026-12-22). The Cloudscape kit's Input has a `Show number control` boolean (read 2026-12-22).

**Mapping**
- [required] Each Figma axis maps to one attribute, property or pseudo-class (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)). Carbon's Code Connect maps its kit this way ([Carbon NumberInput.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/NumberInput/NumberInput.figma.ts)):

  | Figma | Code |
  |---|---|
  | `Size` | `size` |
  | `Validation=Error` | `invalid`, `aria-invalid="true"`, the message tied with `aria-describedby` |
  | `Validation=Warning` | `warn` (Carbon) |
  | `Disabled=True` | `disabled` on the input and both buttons |
  | `State=Hover`, `Focus` | `:hover`, `:focus-visible`, set by the browser |
  | `State=Read-only` | `readonly` on the input; both buttons disabled |
  | `Show steppers=False` | `hideSteppers` (Carbon), `hideStepper` (React Aria) |
  | `Label`, `Description` | the `label`; the hint tied with `aria-describedby` (code-standard rule 15) |
  | step button `Disabled=True` | `disabled`, set when the value reaches `min` or `max` |

**States**
- [contested] **The steppers of a disabled or read-only field.** Carbon disables both buttons; Ant hides them ([Carbon NumberInput source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/NumberInput/NumberInput.tsx), [Ant InputNumber source](https://github.com/ant-design/ant-design/blob/master/components/input-number/index.tsx)).
- [moderate] React Aria sets `data-disabled`, `data-readonly`, `data-required` and `data-invalid` on the field ([React Aria Components NumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/NumberField.tsx)).
- [moderate] Native `type="number"` matches `:in-range` and `:out-of-range` against `min` and `max`; a text input with a scripted spin button does not.

**Differences**
- [required] `Disabled` is its own axis where Carbon's kit folds it into `State` (figma-standard rule 1).
- [moderate] Carbon's `Warning` is a `Validation` value with no native counterpart; it maps to the `warn` prop alone.

**Check**
- *Script*: the component contract lists the set beside the code's props; a `Show steppers` with no prop shows in the parity report (design-code-parity).
- *Judgement*: does the stylesheet read a disabled stepper from the button's own `disabled`?

**Sources.** Carbon, React Aria, Fluent 2, Ant and Elastic source and Code Connect files as linked; the four kits read 2026-12-22.

## In code

**Element**
- [contested] The systems split three ways on the input.
  - Native `input type="number"`: Carbon by default, PatternFly, Elastic and Polaris (sources above).
  - `input type="text"` with `role="spinbutton"`: Fluent 2 ([Fluent 2 useSpinButton](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-spinbutton/library/src/components/SpinButton/useSpinButton.tsx)).
  - `input type="text"` with no spinbutton role: React Aria, since "we can't focus a spin button with VO" ([React Aria useNumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/numberfield/useNumberField.ts)). It sets `aria-roledescription` `number field` instead, except on iOS.
- [moderate] code-standard rule 8 takes the native element where it serves. Where a value needs a unit, a currency or locale digits, the native input cannot hold them ([Units and formatting](#units-and-formatting)).
- [strong] WAI-ARIA allows `role="spinbutton"` on a text input with sibling step buttons ([WAI-ARIA 1.2 spinbutton](https://www.w3.org/TR/wai-aria-1.2/#spinbutton)).
- [moderate] Polaris draws its steppers as an `aria-hidden` `div` holding two `div role="button" tabIndex={-1}` ([Polaris Spinner source](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/TextField/components/Spinner/Spinner.tsx)). Hidden steppers rely on the keys alone.

**Props**
- [strong] `value` or `defaultValue`, `min`, `max`, `step`, `disabled`, `readOnly`, `onChange`, and the field's label and hint. React Aria names the range `minValue` and `maxValue` ([React Aria useNumberField](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/numberfield/useNumberField.ts)).
- [moderate] Beyond these: a larger step (Fluent 2 `stepPage`, Polaris `largeStep`); hidden steppers (Carbon `hideSteppers`, React Aria `hideStepper`, Ant `controls`); the wheel (Carbon `disableWheel`, React Aria `isWheelDisabled`); formatting (React Aria `formatOptions`, Fluent 2 `displayValue` and `precision`).
- [weak] Step-button names are props: React Aria `incrementAriaLabel` and `decrementAriaLabel`, PatternFly `plusBtnAriaLabel` and `minusBtnAriaLabel` (sources above).

**Check**
- *Script*: the parity loop compares each variant's field and steppers with its frame, mirrored under `dir="rtl"` (design-code-parity).
- *Judgement*: does a screen reader announce the value, its limits and the unit on focus?

**Sources.** Carbon, Fluent 2, React Aria, Polaris, PatternFly, Elastic and Ant source as linked; WAI-ARIA 1.2 and the APG spinbutton pattern.
