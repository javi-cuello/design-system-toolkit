# Feedback: messages, status, loading, empty and error states

How an interface tells people what happened, what state something is in, and what to do next: choosing among an inline message, a banner, a toast, a dialog and a status badge; loading indicators; empty states; error pages; success confirmations; and a notifications centre. It serves design-standard's principles *show state and give feedback*, *people in control, mistakes forgiven* and *honest*, applies design-standard rule 10 (a message says what changed and what it does to people) to every message here, and design-standard rule 2 (the layout holds still) to every message that appears and goes. Toasts, banners and alerts, and status badges are components with pages of their own: [`../components/toast.md`](../components/toast.md), [`../components/alert.md`](../components/alert.md), [`../components/badge.md`](../components/badge.md). This page owns loading indicators, empty states and the notifications centre; other pages link here, and nothing here is a rule.

## Choosing the feedback

**Use when / don't use**
- [weak] Use this section before drawing any message: the choice of component is the first decision, and the wrong one cannot be fixed by wording.
- [moderate] Pick by two questions: how wide is the scope (one field, one region, the page, the whole product) and how important is it (must the person act before going on, should they know, or may they ignore it).
- [moderate] Don't use a dialog for news; don't use a toast for anything the person must act on or must not miss.

**How**
- [strong] Order the options from least to most intrusive and take the first that is enough: status badge, inline message, banner, toast, dialog. Lightning's [interface feedback patterns](http://spring-20.lightningdesignsystem.com/guidelines/notifications/interface-feedback/patterns/) also order its components from least to most intrusive, and its principles say "not every interaction requires feedback" ([Lightning interface feedback](http://spring-20.lightningdesignsystem.com/guidelines/notifications/interface-feedback/overview/)).
- [weak] Map scope to component:

| Scope | Must act now | Should know | May ignore |
|---|---|---|---|
| One field or control | inline error (validation) | inline hint | none |
| One region, list or row | inline message in the region | inline message or status badge | status badge |
| The page | banner above the `h1` | banner | none, or a caption |
| The product, not tied to a place | dialog, only if it blocks | toast, or banner on the next page | notifications centre |

- [strong] Place the message next to its cause. Primer's [notification messaging](https://primer.style/ui-patterns/notification-messaging): "Whenever possible, place messages near the action they are related to."
- [moderate] An indicator is passive and attached to an element; a validation is attached to input; a notification is about the system and is either passive or action-required ([NN/g, indicators, validations and notifications](https://www.nngroup.com/articles/indicators-validations-notifications/)). Name which of the three a message is before choosing its component.
- [moderate] A dialog is for a decision the person must make before continuing. Carbon's [notification pattern](https://carbondesignsystem.com/patterns/notification-pattern/): "Only use a modal when the message is critical and needs the user's immediate attention or action." The dialog's behaviour is [focus](../components/modal-dialog.md#focus-in-trapped-returned).
- [weak] Four severities, one vocabulary across every component: information, success, warning, error ([Carbon](https://carbondesignsystem.com/patterns/notification-pattern/)). Each severity has one colour role, one icon and one heading word, used everywhere.

**Cases**
- A save on a settings form fails because the server is down → a banner at the top of the form region saying what was not saved and that the form keeps the input, not a toast: the person must act, and a toast can vanish before they read it.
- A background export finishes while the person is on another page → a toast with no action, plus an entry in the notifications centre: global, passive, and findable again.
- A field's value is too long → an inline error on the field, never a banner or toast: the scope is one field (GOV.UK keeps validation out of its [notification banner](https://design-system.service.gov.uk/components/notification-banner/)).
- Deleting a project → a confirmation dialog with buttons named for the outcome (`Delete project`, `Keep project`); deleting a draft comment → do it and offer undo. Undo or confirmation is [interaction: undo or confirmation](../design/interaction.md#undo-or-confirmation).
- Three messages compete on one page → keep the most severe in its component, fold the rest into it or into the notifications centre; GOV.UK combines banners into one and Carbon shows one banner at a time.

**Accessibility**
- [required] 4.1.3 Status Messages ([W3C Understanding 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)): code-standard lists it among its candidates; until it is a rule, see each message's own page or section ([toast](../components/toast.md), [alert](../components/alert.md), [badge](../components/badge.md), and the sections below).
- [required] 1.4.1 Use of Color: severity is never colour alone; it carries an icon and a word.
- [required] 3.3.1 Error Identification applies to every error message ([*Inline messages*](#inline-messages)).
- [required] Focus after a message replaces content is code-standard rule 14.

**Build**
- [weak] One element per kind: inline message (text tied by `aria-describedby`), banner (`section` labelled by its heading), toast (a persistent `role="status"` region), dialog (`dialog`), status badge (text in a custom element).
- [required] Severity is one attribute, `tone="info|success|warning|error"`, mapped to one colour token, one icon and one heading word per tone (code-standard rules 9 and 22).
- [required] A message that appears without moving focus goes through a live region present from load ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] The icon beside a word is `aria-hidden` (code-standard rule 18).

A message that replaces content: code-standard rule 14; [javascript: *Re-rendering without losing focus or scroll*](../../code/javascript.md#re-rendering-without-losing-focus-or-scroll).

**Check**
- *Script* could: after a scripted action, assert something visible changed within a time bound and sits inside the viewport; list every message component on a page and flag a dialog that opened without a person's action.
- *Judgement*: is this the least intrusive component that is enough, and is it next to its cause?

**Sources.** Lightning, Primer, Carbon and NN/g agree on ordering by intrusiveness and placing near the cause. Primer is the most sceptical of toasts, and inline as the default is Primer's line.

## Inline messages

**Use when / don't use**
- [moderate] Use for feedback about one field, one row, one card or one region, placed beside it.
- [moderate] Use for validation errors, hints that appear on a condition, and a region's own warning.
- [weak] Don't use for news unrelated to what is on screen.

**How**
- [weak] Next to the cause: on a field, at the top of a region, in the row. Carbon: "Place inline notifications near their related items" ([Carbon notification pattern](https://carbondesignsystem.com/patterns/notification-pattern/)); keep the message under two lines.
- [weak] Persist until resolved or dismissed (Carbon). A validation message clears when the input is fixed; timing is [interaction: validation timing](../design/interaction.md#error-prevention-and-validation-timing).
- [weak] Wording: what is wrong and how to fix it, as [content: error messages](../design/content.md#error-messages) sets out.
- [required] A message never pushes the control the person is using (design-standard rule 2): a field's message ([forms: *Error messages and the error summary*](forms.md#error-messages-and-the-error-summary)) appears on submit, or its line is reserved.
- [weak] A form with several errors also gets a summary ([forms: error messages and the error summary](forms.md#error-messages-and-the-error-summary)).

**Cases**
- A row in a table failed to sync → an inline warning icon and short text in a status column, with the detail on the row's page: the scope is one row.
- A field error shown only by a red border → add text and an icon: 3.3.1 and 1.4.1.
- An inline region message about the whole page → promote it to a banner; inline scope must match.
- An inline hint that appears on focus and disappears → keep hints static; text that vanishes is missed ([Apple writing](https://developer.apple.com/design/human-interface-guidelines/writing): "don't show crucial information that could then disappear").

**Accessibility**
- [required] 3.3.1 Error Identification and 3.3.3 Error Suggestion apply to each inline error message.
- [required] A field's message is associated by `aria-describedby`, code-standard rule 15. A message inserted after load is 4.1.3; code-standard's candidate on mounting live regions applies.

**Build**
- [required] A field message is a description: `aria-describedby` on the control, `aria-invalid="true"` while in error ([HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup); code-standard rule 15).
- [weak] It appears on submit, or its line is reserved, so the field never moves while in use ([performance: *Layout stability in code*](../../code/performance.md#layout-stability-in-code)).
- [required] A region message is a `p` or `div` at the region's top with a tone attribute; it is in the server HTML when the state is known at render (code-standard rule 20).
- [required] A message inserted later into a region is announced through a separate live status line, not by putting `aria-live` on the message ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] The error state is styled from `[aria-invalid="true"]`, never a class (code-standard rule 6).

**Check**
- *Script* could: for each `aria-invalid="true"` control, assert a described-by message exists in text.
- *Judgement*: does the message name the actual cause and the fix?

**Sources.** Carbon and GOV.UK agree; the wording sources are in [content: error messages](../design/content.md#error-messages).

## Loading

**Use when / don't use**
- [weak] Use an indicator only when the wait is long enough to be noticed.
- [moderate] Use a skeleton for a page or a container whose layout is predictable; a spinner for a single module or an action; determinate progress when the work can be measured.
- [weak] Don't skeleton toasts, overflow menus, dropdown items, dialogs or other loaders ([Carbon loading pattern](https://carbondesignsystem.com/patterns/loading-pattern/)); some items need only reserved blank space.

**How**
- [weak] How long a wait must be before anything shows, and when progress turns determinate, is [interaction: response times](../design/interaction.md#response-times-and-perceived-performance): nothing under about a second, then a skeleton for a region or a spinner for a module, determinate progress past a few seconds.
- [strong] Skeletons mirror the real layout, built from the same layout component and sized to the expected rows, so nothing moves when content arrives ([NN/g skeleton screens](https://www.nngroup.com/articles/skeleton-screens/): for waits under about ten seconds; a frame-only skeleton reads as broken). Cross-fade to the data with no blank frame between (Lightning's [loading](http://spring-20.lightningdesignsystem.com/guidelines/loading/)).
- [weak] Place the indicator where the content will be; replace a row of adjacent spinners with one (Primer). Load parts as they arrive.
- [weak] Never show `No results` while loading. Loading, empty and error are three states with three designs.
- [weak] A button that starts the work shows its own state, or none: [loading buttons](../components/button.md#loading-buttons). The indicator for a region belongs to the region, not to the button that asked for it.
- [weak] Keep what is on screen during an update: a filter that refetches dims or marks the old rows busy rather than swapping them for a skeleton; a skeleton is for content not yet seen.

**Cases**
- A table fetch takes 400ms → no indicator; show the pressed state on the filter and swap the rows in place.
- A dashboard of six cards loads unevenly → each card shows its own skeleton and fills when ready; one failed card shows its error state while the rest render.
- A dropdown loads its options → `Loading…` inside the open list, never skeleton options.
- One chart refreshes → a spinner in that chart's box; the page stays live.
- A report generation takes 40s → a determinate bar with an estimate and `We'll notify you when it's ready`, with the result also in the notifications centre.
- A skeleton three rows tall for a table that renders twenty → size it to the expected rows or to the container's reserved height; a mismatch causes the shift it was meant to prevent.

**Accessibility**
- [required] 4.1.3: a persistent `role="status"` element carries the loading and loaded announcements; one announcement for a group of skeletons (Primer). `aria-busy="true"` on the updating region holds back partial content and is cleared when done (Primer). The announcement is the status text; `aria-busy` alone says nothing.
- [required] 2.2.2 Pause, Stop, Hide: an animated indicator that runs over five seconds alongside other content needs a way to stop it, or is the only content. Under reduced motion a skeleton's shimmer stops; a spinner keeps a subtle motion, since Primer: loading animations "should not be disabled when for users that prefer reduced motion", but "should be kept as subtle as possible" ([Primer's loading pattern](https://primer.style/product/ui-patterns/loading/)).

**Build**
- [weak] A skeleton is the real layout component rendered with placeholder rows, sized to the expected content ([performance: *Layout stability in code*](../../code/performance.md#layout-stability-in-code)). Its placeholders are `aria-hidden="true"`; the region speaks once:
  ```html
  <p role="status" class="visually-hidden" data-results-status></p>  <!-- in the page from load -->
  <ul aria-busy="true" data-results>
    <li class="skeleton-row" aria-hidden="true"></li> <!-- × the expected row count -->
  </ul>
  ```
- [required] The updating region carries `aria-busy="true"` until done; one `role="status"` line says `Loading results` and then `24 results` ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [weak] A spinner on its own is `aria-hidden` with the status line beside it carrying a specific label (Primer: "loading status checks", [Primer's loading pattern](https://primer.style/product/ui-patterns/loading/)), not a bare `Loading`.
- [required] Measured work is `<progress value max>` with a label; unmeasured is `<progress>` with no `value` ([MDN `progress`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/progress)).
- [weak] The indicator appears after the project's threshold, not at once, and once shown holds a short minimum: one timer, as in [interaction: response times](../design/interaction.md#response-times-and-perceived-performance) and the button version in [loading buttons](../components/button.md#loading-buttons).
- [contested] Shimmer stops under `prefers-reduced-motion`; a spinner slows or turns still ([accessibility: *Reduced motion and colour scheme in code*](../../code/accessibility.md#reduced-motion-and-colour-scheme-in-code)).
- [weak] A framework's loading boundary (React's `Suspense`) is this section's loading branch: its fallback is the skeleton, and boundaries follow the design's loading sequence, not every component. React: "Suspense boundaries should not be more granular than the loading sequence that you want the user to experience" ([React `Suspense`](https://react.dev/reference/react/Suspense)). An update that would swap visible content for a fallback runs as a transition, so the old content stays (React: "Replacing visible UI with a fallback creates a jarring user experience", React `Suspense`).
- [weak] Loading, empty and error are three render branches; empty never renders while a request is pending.

**Check**
- *Script* could: with a throttled network, measure time to first visual change and confirm no indicator shows under the threshold; compare skeleton and loaded bounding boxes within a tolerance; flag an empty-state message rendered while a request is pending.
- *Judgement*: which waits deserve determinate progress, and is the layout predictable enough to skeleton?

**Sources.** Primer, Carbon, NN/g and Lightning as linked agree on skeleton shape; the thresholds and their disagreement (Lightning's 300ms) are in [interaction: response times](../design/interaction.md#response-times-and-perceived-performance). Reduced motion: [Primer's loading pattern](https://primer.style/product/ui-patterns/loading/) keeps the spinner moving, where a blanket reduced-motion block stops it, hence *contested*. Boundaries: [React `Suspense`](https://react.dev/reference/react/Suspense).

## Empty states

**Use when / don't use**
- [weak] Use for every list, table, chart or region that can have nothing in it.
- [moderate] Design Carbon's three kinds separately: first use, user action (no results after a search or filter, or cleared: the person finished or removed everything), and error. Each says something different. This section owns the kinds and their copy; other pages link here.
- [moderate] Don't leave a blank area or an empty grid with headers; don't show a first-use message on a filtered list.

**How**

| Kind | Say | Action |
|---|---|---|
| First use | what will appear here and why it matters | the one action that creates the first item |
| User action: no results | that nothing matches, and what was searched or filtered | clear filters, or widen the search |
| User action: cleared | that the work is done, plainly | the next useful place, or none |
| Error | what failed, in plain words, no codes | retry, or where to go instead |

- [weak] Replace the element that would show: an empty table is replaced, headers and all ([Carbon empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/)).
- [strong] A heading, one to two sentences of reason, one primary action ([Atlassian empty state](https://atlassian.design/foundations/content/designing-messages/empty-state), [Primer empty states](https://primer.style/product/ui-patterns/empty-states/)). Titles as a positive statement: "Start by adding data assets", not "You don't have any data assets" (Carbon).
- [moderate] No dead end: always a path forward (Carbon). Error states are not playful (Primer).
- [required] Keep the region's size so the page does not collapse and jump when content arrives (design-standard rule 2).
- [required] A filter that prevents empty results at the source is better than a good empty state: disabled options at zero are design-standard rule 5 and counts are design-standard rule 11.

**Cases**
- A search returns nothing → `No components match 'buton'`, the query shown, and `Clear search`; never `Create your first component`, which tells the reader to make what they already have.
- An inbox of findings worked to zero → `All findings resolved` with the date of the last audit; no illustration of confetti on a tool page.
- A chart with no data for the period → the empty state in place of the plot area, naming the period, and the axis frame removed: an empty axis reads as a zero.
- The source failed to load → the error kind, with `Try again`; showing `No items` here is a false claim (zero is a figure, missing is not).
- An editor's empty canvas, where items are added by dragging → the first-use state is also the drop target: an area the size of the first item, outlined as a place to drop rather than a message (`Drag a block here`), with the heading, the one sentence and a visible button that adds without dragging (WCAG 2.5.7). While something is dragged over it, it becomes that item's slot; once one item lands, it is gone. Builders draw their empty drop zones this way: Acquia Site Studio shows a placeholder in an empty drop zone and removes it once a component is in it ([Site Studio](https://docs.acquia.com/drupal-starter-kits/add-ons/site-studio/adding-components-your-page-using-visual-page-builder)), and Lightning's builder fills an empty area's drop target to the full width and a default row's height, with a drag handle button and keyboard equivalents ([Lightning drag and drop](https://spring-20.lightningdesignsystem.com/guidelines/builder/drag)).

**Accessibility**
- [required] 1.3.1: the empty state's heading sits at the level of the region's heading. 4.1.3: an empty state that replaces results after a search is a status message ("No results returned" is W3C's own example, [W3C Understanding 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)), announced without moving focus.
- [required] A fallback that appears only when there is nothing is code-standard rule 12.

**Build**
- [required] The empty state replaces the element: the template renders it instead of the table, not an empty `tbody` (code-standard rule 12).
- [required] A heading at the region's level, a paragraph, and one action: a link if it goes somewhere, a button if it acts ([HTML semantics: *Headings and the outline*](../../code/html-semantics.md#headings-and-the-outline)).
- [required] The kind (`first-use`, `no-results`, `cleared`, `error`) is chosen in the model from the data and the request's outcome, not in the template (code-standard rule 29).
- [required] A no-results state after a filter is announced through the existing status line ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [weak] The region keeps a `min-block-size` from its content type, so arrival moves nothing ([performance: *Layout stability in code*](../../code/performance.md#layout-stability-in-code)).

**Check**
- *Script* could: render each data region with an empty data set and with a failed source, and assert a heading and an action exist and no empty `tbody` or axis frame remains; flag error text containing a status code.
- *Judgement*: does each kind say why it is empty, and is the action the one that fills it?

**Sources.** Carbon names three kinds, Primer three with different cuts; the table gives Carbon's user-action kind two rows because their actions differ.

## Error pages

**Use when / don't use**
- [weak] Use when the primary content of a page cannot be shown at all: the address does not exist (404), the server failed (500), or the service is down on purpose (outage, maintenance).
- [weak] Don't use for a failed secondary section: drop or mark that section and keep the page ([ux: degraded states](../design/ux.md#degraded-offline-and-error-states)).

**How**
- [weak] Keep the global header and navigation on every error page; Primer: "Never suppress rendering of the global navigation header" ([Primer degraded experiences](https://primer.style/ui-patterns/degraded-experiences)).
- [weak] **Not found**: heading "Page not found"; say the page cannot be found, suggest checking the address, and link to a place that helps (search, the home page, contact if it exists). No "404", no "oops", no humour, no blame ([GOV.UK page not found](https://design-system.service.gov.uk/patterns/page-not-found-pages/)).
- [weak] **Server problem**: heading "Sorry, there is a problem with the service"; "Try again later"; what happened to any answers in progress; contact or an alternative ([GOV.UK problem with the service](https://design-system.service.gov.uk/patterns/problem-with-the-service-pages/)). No `500`, no `technical difficulties`.
- [weak] **Outage or maintenance**: when it will be back (day, date and time), what happened to work in progress, an alternative and contact. No vague "maintenance" or "improvements" ([GOV.UK service unavailable](https://design-system.service.gov.uk/patterns/service-unavailable-pages/)).
- [weak] No red text and no breadcrumbs on any of them (GOV.UK). The HTTP status code is sent by the server; it is not shown as the headline.

**Cases**
- A docs site's renamed page → redirect the old address; the 404 page is for addresses with no successor. GOV.UK asks for addresses in letters and forms to point to pages that exist.
- A 404 that says `Oops! Looks like you're lost` → `Page not found`, then two sentences and links.
- A dashboard whose only data source is down → the server-problem page inside the product's shell, saying which source and since when, and linking to the last good report if one exists.
- A planned three-hour migration → the unavailable page with the return time, updated as soon as it changes.

**Accessibility**
- [required] 2.4.2 Page Titled: the title names the problem and the site (`Page not found – site name`).
- [required] 1.3.1: one `h1`, which is the problem; code-standard rule 1 for the page's structure.

**Build**
- [strong] The server sends the real status (404, 500, 503 with `Retry-After`); the page is rendered in the product's shell, header and navigation included.
- [required] One `h1` naming the problem; `title` names the problem and the site ([HTML semantics: *Document metadata*](../../code/html-semantics.md#document-metadata)).
- [required] Error pages are static and self-contained, so they render when the app or its scripts fail (code-standard rule 20).
- [weak] A renamed page is a redirect (301), not a 404.
- [weak] No stack trace, path or status code in the visible text; the detail goes to the server log.

**Check**
- *Script* could: request a nonsense path and assert the response status is 404 and the page has the shell, a title naming the problem, and at least one link; flag "404", "500" or "oops" in visible text.
- *Judgement*: does the page say what the person can do now?

**Sources.** GOV.UK's three patterns are the only detailed published guidance and this section follows them; their "Sorry" in the 500 heading is kept, though GOV.UK lists please and sorry as an open question.

## Success confirmation

**Use when / don't use**
- [contested] **Whether to confirm what the screen already shows** (a renamed item showing its new name, a toggled switch, a row gone after delete). Lightning's timely principle skips feedback where it is not needed; NN/g's first heuristic: "systems should always keep users informed about what is going on" ([NN/g, visibility of system status](https://www.nngroup.com/articles/visibility-system-status/)). The product decides and records it.
- [weak] Confirm success where the result is not evident from the screen: the action happened elsewhere, its effect is off-screen, or it took long enough that the person may have looked away.

**How**
- [weak] Prefer showing the changed state in place (the new value, a "Saved" state beside the button, the item at the top of the list) over a separate message. Lightning's timely principle: skip feedback where it is not needed.
- [weak] When a message is needed, choose its component by scope as in *Choosing the feedback*: inline next to the action, a success banner when the person continues a journey (GOV.UK), a confirmation page at the end of a linear journey (GOV.UK; see [Confirmation pages](#confirmation-pages)).
- [moderate] Wording: name what happened to which object; one to two sentences; no "Success!", no "successfully", no exclamation marks ([Atlassian success messages](https://atlassian.design/foundations/content/designing-messages/success-messages)). Always dismissible (Atlassian).
- [weak] Frequent confirmations get shorter and quieter ("Timing and repetition are critical", Atlassian success messages).

**Cases**
- `Item successfully deleted!` toast after a delete in a visible list → remove the toast, keep the list change, offer undo.
- An invite sent by email → `Invitation sent to the address entered`, inline under the form: the effect happens elsewhere and is invisible.
- Saving a long form that stays open → a `Saved at 14:32` note beside the Save button, updated each time.
- Autosave → a quiet persistent state indicator; never mix explicit and automatic saving in one form ([interaction: saving](../design/interaction.md#saving-explicit-or-automatic)).

**Accessibility**
- [required] 4.1.3: a success message that appears without moving focus is a status message in a live region. A success banner shown after a page load may take focus (GOV.UK).
- [required] 1.4.1: the success colour carries a word or icon.

**Build**
- [required] The changed state is the confirmation: the new value re-rendered in place, keeping focus (code-standard rule 14).
- [required] `Saved at 14:32` is a `role="status"` element beside the Save button, present from load, with the time in a `time` element ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [weak] A success banner on the next page is rendered by the server from a one-time flash value, so a refresh does not repeat it ([javascript: *State in the address and history*](../../code/javascript.md#state-in-the-address-and-history)).
- [weak] Success is reported only when the response says so, from its success flag ([javascript: *Errors and an envelope's success flag*](../../code/javascript.md#errors-and-an-envelopes-success-flag)).

**Check**
- *Script* could: flag the words `successfully` or `Success!` in messages; after a scripted save, assert a status message or a visible changed state exists.
- *Judgement*: would the person know it worked without the message?

**Sources.** Atlassian and GOV.UK agree on wording; Lightning's timely principle and NN/g's [visibility of system status](https://www.nngroup.com/articles/visibility-system-status/) pull apart on confirming what is already evident.

## Confirmation pages

The page a person lands on when a transaction is complete: an application sent, a survey finished, a booking made. A success message inside a continuing task is *Success confirmation* above; the feedback link and the contact details this page carries are [help and feedback](help-and-feedback.md).

**Use when / don't use**
- [strong] Use a page of its own at the end of a transaction: GOV.UK, to "let users know they've completed a transaction" ([GOV.UK confirmation pages](https://design-system.service.gov.uk/patterns/confirmation-pages/)); NHS, "at the end of a transactional journey" ([NHS confirmation page](https://service-manual.nhs.uk/design-system/patterns/confirmation-page)); ONS, at the end of a survey ([ONS confirmation page](https://service-manual.ons.gov.uk/design-system/patterns/confirmation-page)); Scotland, "at the end of a transaction or application form" ([Scottish Government form submission results page](https://designsystem.gov.scot/patterns/form-submission-results-page)); VA's form template ends on one ([VA confirmation page template](https://design.va.gov/templates/forms/confirmation)).
- [weak] Not for a problem with the service: ONS sends those to its error and status pages ([*Error pages*](#error-pages)).
- [weak] Not every ending is a success: Scotland's results page has three outcomes, successful, not successful and incomplete, and "Tone is very important on a 'not successful' page" (Scottish Government); an incomplete one says what happens next and when, how the person will hear the result and who to contact.

**How**
- [strong] Lead with a heading that says the transaction is done: GOV.UK's panel title, "Application complete" (GOV.UK confirmation pages); NHS's panel heading; ONS's "Thank you for completing the survey" (ONS confirmation page); Scotland's success notification panel. VA departs: its `h1` stays the form's title and a success alert below it confirms.
- [strong] Give the reference number, set apart, and say what it is for: GOV.UK in its panel, NHS (explain it, and show it only if people need to keep it), ONS (may include a date and reference), VA (the confirmation number in its alert), USWDS (record the reference numbers, [USWDS keep a record](https://designsystem.digital.gov/patterns/complete-a-complex-form/keep-a-record/)).
- [strong] Say what happens next and when: GOV.UK, NHS, "what will happen next and when" (NHS confirmation page); Scotland, "What happens next" (Scottish Government); VA (a process list), USWDS (next steps and timeframes). NHS also reassures where nothing more is needed.
- [strong] Let the person keep a record of what they sent: GOV.UK (a way to save it, such as a PDF), VA (a download link and a primary Print button, printing being the most-clicked action in its research), USWDS, "Include a complete recap of all questions and their submitted answers" (USWDS keep a record); and NHS shows a summary list of what was sent.
- [moderate] Show a copy of the answers on the page, not only in a download: VA, "An HTML representation of a form submission is required in addition to a PDF download" ([VA keep a record](https://design.va.gov/patterns/help-users-to/keep-a-record-of-submitted-information)); USWDS, a complete recap.
- [moderate] Mask identifiers in the record: VA masks social security numbers and the like; USWDS shows at most the last four digits.
- [moderate] Link to what people are likely to need next: GOV.UK's links to likely next needs; VA's "Back to VA.gov" (VA confirmation page template) secondary action.
- [weak] Keep the page sparse: NHS, "Avoid including too many different components on a confirmation page" (NHS confirmation page), after screen reader users were confused.
- [weak] Never time the person out of the page: ONS.

The page also links to a feedback page and gives a way to reach a person: both are owned by help and feedback, [*Service feedback and satisfaction*](help-and-feedback.md#service-feedback-and-satisfaction) and [*Contacting a person*](help-and-feedback.md#contacting-a-person).
- [weak] No exclamation marks and no "Thanks!": ONS; Atlassian's wording guidance above says the same of success messages.

**Cases**
- A success toast after the last step of an application, on the form's own page → a confirmation page with a heading that names what was done, the reference, and what happens next.
- A reference number in body text among other numbers → set it apart in the panel or heading area, in a monospaced face if it mixes letters and digits.
- A confirmation that only offers a PDF → show the answers on the page too, and offer the PDF and Print beside them.
- The full account number on the printed record → mask it to the last four digits.

**Accessibility**
- [required] The page has a title that says the transaction is complete, 2.4.2 Page Titled; it is a new page, so its `h1` is where reading starts (code-standard rule 1).
- [required] A coloured panel keeps its text at 4.5:1 and anything interactive inside it visible on focus (1.4.3 Contrast (Minimum), 2.4.7 Focus Visible); NHS: "If you add any interactive elements, make sure the panel or focus state are still accessible" (NHS confirmation page).
- [weak] Keep links and buttons out of the coloured panel: GOV.UK warns interactive elements inside it are not accessible by default; NHS asks the same care.
- [contested] **Whether the panel is announced.** ONS's success panel carries `role="alert"` and `tabindex="-1"` with a visually hidden "Completed:" (ONS confirmation page); GOV.UK and NHS use a plain heading on a new page, which a screen reader reads from the top.

**Build**
- [required] The transaction that leads here is a real POST form that completes with no script (code-standard rule 20).
- [moderate] The page is reached by a redirect after that POST, so it has its own address, a refresh resends nothing, and a bookmark returns to it ([javascript: *State in the address and history*](../../code/javascript.md#state-in-the-address-and-history)): GOV.UK notes people bookmark it as a receipt; Scotland gives the results page its own URL apart from the form.
- [weak] The confirmation is a `div` holding the `h1` and the reference: GOV.UK's `govuk-panel govuk-panel--confirmation`, an `h1` and a body with the reference in `strong`; NHS's panel heading is an `h1` too.
- [weak] Identifiers that mix letters and digits are set in a fixed-width face or `pre`: USWDS alone; GOV.UK sets the reference on its own line in bold instead.
- [moderate] The record of answers is a description list, the check-answers list without its change links ([forms: *Check answers before submitting*](forms.md#check-answers-before-submitting)); NHS uses a summary list without borders, VA an accordion.
- [moderate] A print stylesheet: VA drops the breadcrumbs and prints at full width; USWDS removes unneeded headers, footers and images and uses 12pt type or more, half-inch margins, full link addresses and repeated table headers; VA prints accordion content even when closed ([CSS paged media](https://www.w3.org/TR/css-page-3/)).
- [weak] The Print button is a `button type="button"` calling `window.print()`, shown only when script runs (code-standard rule 20); VA's is a primary button. A `beforeprint` listener opens closed `details` so they print, as VA's closed accordion content prints ([HTML `beforeprint`](https://html.spec.whatwg.org/multipage/indices.html#event-beforeprint)).

**Check**
- *Script* could: submit a transaction and assert the landing page has its own address, an `h1`, a reference, a feedback link and a contact link; reload it and assert nothing posts again; print-render it and assert the breadcrumbs are gone and closed sections print.
- *Judgement*: does the page say what happens next, and when, in words the person can act on?

**Sources.** GOV.UK, NHS, ONS, Scotland, VA (its confirmation template and its keep-a-record pattern) and USWDS as linked; Scotland's alone covers the not-successful and incomplete outcomes.

## Notifications centre

**Use when / don't use**
- [weak] Use when a product sends many system-generated messages, or when timed toasts need a place to be found again ([toast](../components/toast.md#toasts)).
- [weak] Don't use as the only route for anything urgent; don't add one for a product that sends a few messages a week.

**How**
- [weak] Opened and closed by the person; messages in reverse chronological order; a way to manage preferences ([Carbon notification panel](https://carbondesignsystem.com/patterns/notification-pattern/)).
- [weak] Each entry: what happened, to what, when (absolute time available, see the data patterns), and a link to the object.
- [weak] Unread count as a badge on the trigger, capped (for example `99+`); read state per entry and `Mark all as read`.
- [moderate] Give each notification type an urgency level from a written scale and let people change what they receive in the product (Apple's [managing notifications](https://developer.apple.com/design/human-interface-guidelines/managing-notifications)). Every team thinks its message is urgent; the scale stops inflation.
- [weak] Empty state: `No notifications`, with a link to preferences.

**Cases**
- A toast for `Export ready` auto-dismisses → the same entry lands in the centre, which is what makes the timer acceptable (2.2.1).
- Fifty identical `Sync completed` entries a day → group them, or stop sending them: a passive event that recurs is noise.
- A release-blocking failure → a banner on the affected page and an entry in the centre; the centre alone would be missed.

**Accessibility**
- [required] The trigger's name includes the unread count (`Notifications, 3 unread`); an icon-only trigger is code-standard rule 18.
- [required] The panel is a dialog or a disclosure; Escape and light dismiss are code-standard rule 19 when built on `details`.
- [weak] New entries arriving while the panel is closed update the count without announcing each one.

**Build**
- [required] A trigger `button` whose name includes the count (`Notifications, 3 unread`), the badge glyph `aria-hidden` (code-standard rule 18).
- [required] The panel is a non-modal `popover` or a `dialog`, opened by the trigger; built on `details`, it adds Escape and light dismiss (code-standard rule 19; [HTML semantics: *Disclosure, dialogs and popovers*](../../code/html-semantics.md#disclosure-dialogs-and-popovers)).
- [required] Entries are a list (`ol`, newest first), each a link to its object with a `time datetime`; an unread entry says so in text (a visually hidden "Unread"), not only by weight or a dot ([HTML semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures)).
- [weak] New entries arrive by polling or a stream; only the count updates while closed, without a live announcement per entry ([javascript: *Polling and live data*](../../code/javascript.md#polling-and-live-data)).
- [required] `Mark all as read` is a form post, so it works without script (code-standard rule 20).

**Check**
- *Script* could: assert the trigger's accessible name changes with the count; assert entries are in descending time order and each carries a `time` element.
- *Judgement*: does each notification type have an urgency level, and is anything urgent only here?

**Sources.** Carbon and Apple agree on user control of notifications; Apple's four interruption levels are the written scale this section points to.
