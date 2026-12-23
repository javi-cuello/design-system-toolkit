# Meter

A meter is a gauge: a bar showing a known quantity within a known range, such as storage used or a battery level. This page owns the meter as a component, in design, in Figma and in code: when a value is a meter, its range and tones, a value past the maximum, and its element. Work the system is doing, filling as it advances, is the [progress indicator](progress-indicator.md), which owns the shared bar's label, value and Figma layers. A chart of many values is [data visualisation](../patterns/data-visualisation.md#choosing-a-chart-by-its-job); a budget bar on a report is [timesheets](../patterns/timesheets.md).

```kb-facts
{
  "kind": "meter",
  "parts": [
    { "part": "meter", "element": "meter", "role": "meter", "name": ["label", "aria-labelledby", "aria-label"], "aria": ["aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-valuetext", "aria-describedby"], "pseudo": [], "keys": [], "focus": [] }
  ],
  "sources": ["https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element", "https://www.w3.org/TR/wai-aria-1.2/", "https://www.w3.org/WAI/ARIA/apg/patterns/meter/", "https://www.w3.org/TR/html-aam-1.0/", "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meter"]
}
```

## Overview

**Use when / don't use**
- [required] A measurement within a known range is a meter; work in progress is not. HTML: the element "should not be used to indicate progress (as in a progress bar)". It also says `progress` "is the wrong element to use for something that is just a gauge" ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element), [HTML `progress`](https://html.spec.whatwg.org/multipage/form-elements.html#the-progress-element)).
- [strong] Typical meters: disk usage, a query's relevance, a vote share (HTML `meter`); a battery or fuel level ([APG meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/)); storage space and tutorials completed ([Spectrum Web Components meter](https://cdn.jsdelivr.net/npm/@spectrum-web-components/meter/README.md)).
- [contested] **A meter of its own, or the progress bar.** Spectrum and React Aria ship a `Meter` apart from their progress bar ([React Aria Meter](https://react-aria.adobe.com/Meter)). Carbon's progress bar says don't use it "When the progress is determined by user actions such as tutorials completed, or storage space" ([Carbon progress bar](https://carbondesignsystem.com/components/progress-bar/usage/)). Fluent 2 uses its progress bar "to show system progress scenarios, like indicating how much storage is left" ([Fluent 2 progress bar](https://fluent2.microsoft.design/components/web/react/core/progressbar/usage)). Primer's ProgressBar is "a simple chart" ([Primer ProgressBar](https://primer.style/product/components/progress-bar/)). Elastic's determinate bars "can be used as simple bar charts" ([EUI progress](https://eui.elastic.co/docs/components/display/progress/)). This page follows a meter of its own: HTML, a normative spec, calls `progress` wrong for a gauge (above), ARIA gives the gauge its own `meter` role ([WAI-ARIA `meter`](https://w3c.github.io/aria/#meter)), and Carbon's usage page agrees with them.
- [weak] Spectrum frames the meter as driven by the person: its "progress is determined by user actions, rather than system actions" (Spectrum Web Components meter).

**Anatomy**
- [moderate] A label naming what is measured, a track for the whole range, a fill to the value, and the value in text. Spectrum lists "A label", "A progress track", "A fill bar" and "A percentage value" (Spectrum Web Components meter). Carbon's meter chart takes a title, a bar and an optional peak line ([Carbon Charts meter options](https://github.com/carbon-design-system/carbon-charts/blob/master/packages/core/src/interfaces/charts.ts)).
- [required] An accessible name: `meter` lists "Accessible Name Required: True" ([WAI-ARIA `meter`](https://w3c.github.io/aria/#meter)).
- [moderate] Not focusable and not interactive: the APG's keyboard interaction is "Not applicable" (APG meter). React Aria's `Meter` renders a `div` with no tab stop ([Meter.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Meter.tsx)).

## Value and range

The label, value label and helper text follow the progress bar's: [progress indicator: *Labels and values*](progress-indicator.md#labels-and-values). This section covers what is the meter's own.

**Use when / don't use**
- [required] No limit, no meter. HTML calls a `meter` without a known maximum wrong: "it would be wrong to use this to report a weight, or height, unless there is a known maximum value". One with no `max` takes 1.0 and looks "maxed out". The spec's fix: "one would either not include the meter element" ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element)). So nothing booked shows the count alone, never an empty bar.
- [weak] A zero limit is not a limit: Shopify's `s-progress` turns "a `max` of `0` or less" into 1 ([Shopify Progress](https://shopify.dev/docs/api/app-home/latest/web-components/feedback-and-status-indicators/progress.md)). So a bar fed a zero budget draws as if it had one.

**How**
- [moderate] The figures give both numbers in the person's units: Clockify's status reads "15 (of 25h)" ([Clockify tracking project progress](https://clockify.me/help/projects/tracking-project-progress)). The HTML spec's own example reads "6 blocks used (out of 8 total)" (HTML `meter`).
- [moderate] A percentage is the default, units an option. React Aria formats a percentage unless given a `valueLabel`, "e.g. 1 of 4" ([React Aria Meter](https://react-aria.adobe.com/Meter)). Spectrum's anatomy shows "A percentage value" ([Spectrum Web Components meter](https://cdn.jsdelivr.net/npm/@spectrum-web-components/meter/README.md)).

**Cases**
- A project with nothing booked shows "0 of 0" over an empty track → no bar; the count alone.
- `<meter value="12">12cm</meter>` for a height → plain text; a height has no known maximum.
- A storage meter reading "73%" with no units → the units and both numbers: 7.3 of 10 GB used.

**Accessibility**
- [required] 4.1.2 Name, Role, Value: the name, the role and the value are exposed (WAI-ARIA `meter`).
- [strong] The value is said in words where a percentage would mislead. The APG notes "Assistive technologies often present aria-valuenow as a percentage" and offers a battery's `aria-valuetext` ([APG meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/)). HTML asks for "a textual representation of the gauge's state" (HTML `meter`).

**Build**
- [required] `min` and `max` are always set, since their defaults differ. HTML's range without them "is assumed to be 0..1" (HTML `meter`). ARIA's `aria-valuemax` "defaults to 100" ([WAI-ARIA `meter`](https://w3c.github.io/aria/#meter)).
- [required] `value` never above `max` or below `min`: HTML's authoring requirement is "minimum ≤ value ≤ maximum" ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element)). ARIA: "The value of aria-valuenow MUST NOT fall below or exceed the computed values of aria-valuemin and aria-valuemax" (WAI-ARIA `meter`).
- [required] A `role="meter"` element sets `aria-valuenow`, which WAI-ARIA 1.2 lists under the role's required states and properties, with `aria-valuemin` and `aria-valuemax` ([WAI-ARIA 1.2 `meter`](https://www.w3.org/TR/wai-aria-1.2/#meter)).
- [required] A unit or a count goes in `aria-valuetext` on a `role="meter"` element, or in visible text tied by `aria-describedby` (code-standard rule 15). React Aria sets `aria-valuetext` from its value label ([useProgressBar](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/progress/useProgressBar.ts)).

**Check**
- *Script* could: flag a `meter` with no `max`, a `role="meter"` with no `aria-valuemax`, and a value outside its range.
- *Judgement*: does the value read in the person's units, with both numbers?

**Sources.** HTML, WAI-ARIA and the APG set the element; React Aria and Spectrum agree on a label and a value in text. Clockify and Shopify as linked.

## Ranges and tones

**Use when / don't use**
- [strong] A meter whose value can be good or bad marks where the value falls. HTML splits the gauge into "low", "medium", and "high" parts ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element)). Carbon's meter chart maps `status.ranges` to `success`, `warning` and `danger` ([Carbon Charts meter model](https://github.com/carbon-design-system/carbon-charts/blob/master/packages/core/src/model/meter.ts), [enums](https://github.com/carbon-design-system/carbon-charts/blob/master/packages/core/src/interfaces/enums.ts)). PatternFly's utilization donut changes colour "when data reaches the given threshold" ([ChartDonutUtilization](https://github.com/patternfly/patternfly-react/blob/main/packages/react-charts/src/victory/components/ChartDonutUtilization/ChartDonutUtilization.tsx)).
- [weak] A meter with no good or bad reading takes a neutral tone: Spectrum's informative variant suits "a neutral or non-semantic value, such as the number of tutorials completed" ([Spectrum Web Components meter](https://cdn.jsdelivr.net/npm/@spectrum-web-components/meter/README.md)).

**How**
- [contested] **The tone from the value, or from the caller.** From the value: HTML's `low`, `high` and `optimum`, Carbon's `status.ranges` and PatternFly's `thresholds` (sources above). From the caller: Spectrum's `variant`, one of `informative`, `positive`, `notice` and `negative` ([S2 Meter source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Meter.tsx)). This page follows the value: three of the four sources derive the tone from the value, and a tone computed from the value and its boundaries cannot disagree with the number shown. A library whose tone is a caller's prop gets it from the same computation in the model (Build).
- [moderate] Which end is good is part of the meter. In HTML, an `optimum` above `high` "indicates that the higher the value, the better" (HTML `meter`). PatternFly's `invert` shows "a warning below 60% and an error below 20%" (ChartDonutUtilization).
- [weak] Spectrum names the tones by meaning: notice "when space remaining is becoming limited", negative for "a critical situation that needs their urgent attention" (Spectrum Web Components meter).

**Cases**
- A storage meter at 92% in the same blue as at 10% → a danger tone past the high boundary, and the words say it.
- A battery meter that turns red when full → `optimum` sits high, so a full battery is the optimum region.
- A tone shown only by colour → the value text and a word for the state carry it too.

**Accessibility**
- [required] 1.4.1 Use of Color: colour "is not used as the only visual means of conveying information" ([Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)). The tone's meaning is in text. 1.4.11 holds for each tone's fill against the track.
- [required] ARIA has no tone: "there are no WAI-ARIA properties corresponding to the low, optimum, and high attributes" ([WAI-ARIA `meter`](https://w3c.github.io/aria/#meter)). The tone reaches a screen reader only through text.

**Build**
- [required] On a native `meter`, `low`, `high` and `optimum` give the browser the regions to show ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element)). With `optimum` below `low`, the range above `high` "must be treated as an even less good region" (HTML `meter`).
- [required] A `role="meter"` element has no regions, so it carries the tone in one attribute computed in the model. That attribute is styled from a status token, never a class or a literal colour (code-standard rules 9 and 22).
- [moderate] WebKit draws each region of a native meter with its own pseudo-element, the even less good one red by default ([MDN `::-webkit-meter-even-less-good-value`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/::-webkit-meter-even-less-good-value)). MDN says the browser "may color the meter's bar differently" by `optimum` ([MDN `meter`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meter)).

**Check**
- *Script* could: flag a tone attribute or class with no text beside the meter that says it; a `meter` with `low` above `high`.
- *Judgement*: is it clear which end is good?

**Sources.** HTML and WAI-ARIA set the regions; Carbon Charts, PatternFly and Spectrum as linked. They agree a meter marks good and bad; they split on whether the value or the caller sets the tone.

## A meter past its maximum

Usage against a budget or quota (days used of days booked, storage, seats) can run past the limit; this section covers that value.

**How**
- [required] The element cannot hold an overrun. HTML clamps: "if the candidate actual value is greater than the maximum value, then the actual value is the maximum value" ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element)). ARIA forbids it ([WAI-ARIA `meter`](https://w3c.github.io/aria/#meter)), as *Value and range* quotes. Past the limit the bar is full.
- [contested] **Full bar or a bar past the end.** Clamped to full: Carbon (`cappedValue`, [Carbon ProgressBar source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/ProgressBar/ProgressBar.tsx)) and Atlassian (`Math.min(value, MAX_VALUE)` for `aria-valuenow`, [Atlaskit progress-bar 5.3.7](https://cdn.jsdelivr.net/npm/@atlaskit/progress-bar@5.3.7/dist/esm/components/progress-bar.js)). Also React Aria (`clamp(value, minValue, maxValue)`, [Meter.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Meter.tsx)) and Shopify ("Values outside the scale are clamped", [Shopify Progress](https://shopify.dev/docs/api/app-home/latest/web-components/feedback-and-status-indicators/progress.md)). Past the end: Clockify's project bar "will go past 100% to reflect overage", "125% = 25% over the estimate" ([Clockify project estimates](https://clockify.me/help/troubleshooting/project-issues/understanding-project-estimates)). Harvest grows a red bar once a project is over budget ([Harvest projects overview](https://support.getharvest.com/hc/en-us/articles/360048181432); search excerpt, the page refuses a fetch, unchecked). This page follows the full bar: HTML and ARIA leave the element no other value (above), the four libraries agree, and the overrun is said in words instead.
- [moderate] The danger colour marks the limit reached or passed. Shopify: "Use `critical` and `warning` for progress that signals a problem, like an exhausted limit", its example an API limit at 96 of 100 ([Shopify Progress](https://shopify.dev/docs/api/app-home/latest/web-components/feedback-and-status-indicators/progress.md)). Clockify's forecast chart: when the curve "exceeds the solid budget line", "the line color updates to indicate that your project has gone over" ([Clockify forecast chart](https://clockify.me/help/projects/forecast-chart)). Atlassian's bar has no such tone: `appearance` is `default`, `success` or `inverse` (Atlaskit progress-bar 5.3.7).
- [weak] PatternFly's bullet chart draws a measure past its range as a type of its own, `Measure out of range` (the PatternFly kit, read 2026-12-22).
- [moderate] The overrun is said in words. Google names the state: "When you're over quota, it means you use more storage space than you have available" ([Google storage](https://support.google.com/googleone/answer/9312312?hl=en)). Clockify says how far, "25% over the estimate" (Clockify project estimates); Harvest lists "Over budget projects" (Harvest projects overview, unchecked).
- [weak] The words sit under the bar, in the helper text: Carbon's error status "must convey the problem in the error helper text" ([Carbon progress bar](https://carbondesignsystem.com/components/progress-bar/usage/)). No source read places an overrun's words on their own.
- [weak] Carbon's `error` status is not an overrun: it sets the value to 0, emptying the bar (Carbon ProgressBar source).

**Cases**
- 79 of 5 days drawn as a fill 16 times the track's length → a full bar in the danger tone, with the count and how far over in words.
- An overrun shown only by a red fill → the words say it too; a full bar at the limit and past it look the same.
- `<meter max="5" value="79">` → the browser draws 5 of 5; the 79 lives in the text beside it.

**Accessibility**
- [required] 1.4.1 Use of Color, as *Ranges and tones* applies it: the overrun's words carry the state, never the danger fill alone ([Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)).

**Build**
- [required] The model clamps the value for the element and keeps the real count for the text (code-standard rule 29; the range is *Value and range*'s Build).
- [required] The over-state uses the regions of *Ranges and tones*: with `optimum` below `low`, a full bar falls in the even less good region ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element)).
  ```html
  <label for="days-1">Days used</label>
  <meter id="days-1" min="0" max="5" low="4" high="4.99" optimum="0" value="5"
         aria-describedby="days-1-text" data-state="over"></meter>
  <span id="days-1-text">79 of 5 days, 74 over</span>
  ```
- [required] The overrun text is a description, tied by `aria-describedby`, never part of the name (code-standard rule 15).

**Check**
- *Script* could: flag a `meter` or `aria-valuenow` above its maximum; a danger tone with no overrun text beside it.
- *Judgement*: does the reader learn how far over, not only that it is over?

**Sources.** HTML, WAI-ARIA, MDN and WCAG set the element. Carbon, Atlassian, Shopify and React Aria clamp; Clockify draws past the end; Harvest's help refused a fetch. GitHub's, Google One's, Basecamp's and Bonsai's usage bars are not described in their public docs read, November 2026.

## In Figma

No kit read draws a meter component (the Carbon, Atlassian, Cloudscape, Codex, Elastic, Material 3, Fluent 2, PatternFly, Primer and USWDS kits, read 2026-12-22). The bar's layers, value axis and fill follow [progress indicator: *In Figma*](progress-indicator.md#in-figma); this section covers what is the meter's own.

**Layers**
- [required] Auto layout throughout, the label row (`Label`, `Value`) above the `Track`, the `Fill` inside it (figma-standard rule 33). Layers take the code's part names, the same in every variant (figma-standard rule 10).
- [weak] A kit that draws a gauge draws it as a chart: PatternFly's `Donut chart` has `Type` values `Utilization` and `Utilization with thresholds` (the PatternFly kit, read 2026-12-22).

**Properties**
- [required] `Label` and `Value` are text properties; a `Show value` boolean sits directly above `Value` (figma-standard rules 5, 21 and 37).

**Variants and states**
- [required] No hover, press or focus frames: nothing is interactive, and figma-standard rules 36 and 39 ask states and focus of interactive components only.
- [contested] **What the tone axis holds.** PatternFly's utilization donut draws `State` with `Okay`, `Warning` and `Danger`. Fluent 2's and PatternFly's progress bars draw `State` with `Default`, `Success`, `Error` and `Warning`. Carbon's draws `Status` with `Active`, `Success` and `Error`; Atlassian's `type` holds `default`, `success` and `inverse` (the kits named, read 2026-12-22). Spectrum's code has `variant` with four values (S2 Meter source). figma-standard rule 56 takes the code prop's name and values.

**Tokens**
- [required] Track, fill, tone colours, radius and height are bound as figma-standard rules 24, 28 and 29 ask; each tone binds its own colours (figma-standard rule 48).
- [required] WCAG 1.4.11 holds for each tone's fill against the track and the surface in every mode (figma-standard rule 32 covers the text).

**Check**
- *Script*: figma-components-audit runs the rules cited above; the snapshot's contract lists the tone axis beside the code's prop.
- *Judgement*: does every tone a project's code sets have a frame, with its words?

**Sources.** The Carbon, Atlassian, Cloudscape, Codex, Elastic, Material 3, Fluent 2, PatternFly, Primer and USWDS kits, read 2026-12-22, by their page names and their progress and chart pages. Spectrum's kit was not read. Spectrum's S2 source for the variant prop.

## Alignment with code

**Structure**
- [moderate] Where a library ships a meter, it is the progress bar's machinery with another role. React Aria's `useMeter` calls `useProgressBar` and sets `role: 'meter'` ([useMeter](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/meter/useMeter.ts)). Spectrum's S2 `Meter` wraps it with a label, value text, track and fill (S2 Meter source).
- [weak] Carbon's meter is a chart, not a core component: `MeterChart` lives in `@carbon/charts` ([Carbon Charts meter options](https://github.com/carbon-design-system/carbon-charts/blob/master/packages/core/src/interfaces/charts.ts)). Figma mirrors whichever split the project's code has.

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Label` | the `label` for the meter, or `aria-labelledby` |
  | `Value`, `Show value` | the visible value text; a unit goes in `aria-valuetext` |
  | the tone axis | `low`, `high` and `optimum` on a native meter; a tone prop or attribute on `role="meter"` |
  | `Size` | `size` |

**States**

The meter takes no focus or pointer state ([*Overview*](#overview), Anatomy), so no frame mirrors a pseudo-class.

- [required] On a native `meter` the browser sets the tone from the regions ([*Ranges and tones*](#ranges-and-tones), Build; [HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element)). On `role="meter"` a prop sets it.

**Differences**
- [required] No frame draws a fill past the track: code clamps the value ([HTML `meter`](https://html.spec.whatwg.org/multipage/form-elements.html#the-meter-element); *A meter past its maximum*).

**Check**
- *Script*: the component contract lists the tone axis beside the code's tone prop or the native regions; a value with no prop is a finding (design-code-parity).
- *Judgement*: could a developer build every frame from the value, the range and the tone?

**Sources.** React Aria's and Spectrum's sources, and Carbon Charts, as linked. They agree a meter is a read-only bar; they split on a component of its own or a chart.

## In code

**Element**
- [required] A native `meter` with a `label`, `min` and `max`; its implicit role is `meter` ([MDN `meter`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meter)). The markup is *A meter past its maximum*'s Build (code-standard rule 8).
- [contested] **The role a scripted meter carries.** React Aria sets `role: 'meter'` alone (useMeter). Spectrum Web Components renders `role="meter progressbar"` "to ensure proper semantics for assistive technologies" ([Spectrum Web Components meter](https://cdn.jsdelivr.net/npm/@spectrum-web-components/meter/README.md)). This page follows `role="meter"` alone: the APG pattern says "The element serving as the meter has a role of meter" ([APG meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/)), and the native element, the first choice, needs neither.

**Props**
- [moderate] The value, its range and a value label: React Aria's `value`, `minValue`, `maxValue`, `valueLabel` and `formatOptions` ([React Aria Meter](https://react-aria.adobe.com/Meter)). The native element's `value`, `min`, `max`, `low`, `high` and `optimum` (HTML `meter`).
- [weak] A tone prop: Spectrum's `variant`, default `informative` (S2 Meter source).

**Check**
- *Script*: a test could assert every meter has a name, a `max`, and a value inside its range.
- *Judgement*: is the value readable without the bar?

**Sources.** HTML, MDN and the APG; React Aria and Spectrum sources as linked. They agree on a labelled, read-only element with a range; they split on a fallback role.
