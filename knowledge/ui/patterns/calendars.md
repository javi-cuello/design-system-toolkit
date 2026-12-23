# Calendars

How time is shown on a calendar: choosing between the month grid, the week and day views and the list (agenda) view; the day cell, with its date, today, weekends, days outside the month and overflow; what an entry shows, including its colour and its status; moving between periods, with the heading, Previous, Next, Today and the view switch; the calendar on a phone; empty periods; absence calendars, with holidays, half days and their legend; and the semantics and keyboard model behind it. It serves the principles *show state and give feedback* (the reader always knows which period is on screen and which day is today), *consistent, not uniform* (the views and controls people know from shipping calendars) and *for everyone, in any context* (a calendar a keyboard and a screen reader can read). It applies design-standard rule 2 (the frame holds still when the period changes), design-standard rule 4 (a short view switch is segmented), design-standard rule 5 (a period that cannot be reached is disabled, not hidden) and design-standard rule 15 (an entry's status has one name, colour role and icon). Picking one date in a form is [selection: date and time entry](selection.md#date-and-time-entry). A grid of days coloured by a measure is a chart, [data visualisation: calendar heatmaps](data-visualisation.md#calendar-heatmaps). How dates and times are written is [data: dates and times](data.md#dates-and-times). Adding, moving and editing entries is [`calendar-events.md`](calendar-events.md), not this one. All-day entries beside timed ones are *All-day and timed entries together* below; time logged by the day or the hour is [`timesheets.md`](timesheets.md).

## Choosing the view

**Use when / don't use**
- [strong] **Month** for an overview of a span of weeks: which days are taken, which are free, what is coming. Atlassian uses its calendar "to visually present dates across the span of a month" ([Atlassian calendar](https://atlassian.design/components/calendar/usage)); Google Calendar, Zoom and Basecamp all offer a month view ([Google Calendar, change your view](https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop); [Zoom, viewing scheduled meetings](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060655); [Basecamp calendar](https://5.basecamp-help.com/article/1120-calendar)).
- [strong] **Week, work week or day** when entries have times and their length matters. Google offers Day, Week and 4 days; Zoom offers Day, Work Week and Week; Outlook lets the reader choose which days a work week holds ([Microsoft Support, change how you view your calendar](https://support.microsoft.com/en-us/office/change-how-you-view-your-calendar-a4e0dfd2-89a1-4770-9197-a3e786f4cd8f)).
- [strong] **List (agenda, schedule)** when the reader asks `what is next?` or reads one entry after another. Google, Zoom, Basecamp and FullCalendar each ship one ([FullCalendar list view](https://fullcalendar.io/docs/list-view)). Calendly's meetings page is only a list: "all your meetings in one timeline", "grouped by date" ([Calendly, manage your meetings](https://calendly.com/help/how-to-manage-your-meetings)).
- [moderate] **The list view for screen-reader users.** Google: "We recommend the use of schedule view, also called agenda view, with a screen reader" ([Google Calendar with a screen reader](https://support.google.com/calendar/answer/6101541?hl=en)). Its month view warns that "Multiple events may not show on screen" ([Google Calendar with a screen reader](https://support.google.com/calendar/answer/6101541?hl=en)).
- [weak] **Year** for a whole year at a glance; Google lists Year among its views ([Google](https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop)).
- [weak] **A grid and a list together** when the reader both scans for gaps and reads the detail. Basecamp 3 put "a grid showing the current month + the next month" above "a straightforward agenda view"; a click on a day moves the agenda to it ([Signal v. Noise, Basecamp 3 schedule design](https://signalvnoise.com/svn3/new-in-basecamp-3-an-all-new-schedule-design/)). Basecamp's current calendar toggles between a monthly view and a chronological list ([Basecamp calendar](https://5.basecamp-help.com/article/1120-calendar)).
- [moderate] Don't use a calendar where the dates are far from today. NN/g: calendar pickers suit dates "within less than a year"; further away they "require too much navigation" ([NN/g, date input](https://www.nngroup.com/articles/date-input/)). Carbon uses a calendar "when the user needs to know a date's relation to other days" ([Carbon date picker](https://carbondesignsystem.com/components/date-picker/usage/)).

**How**
- [strong] **Offer only the views the task needs.** MUI's scheduler limits the views with a `views` prop and sets the first with `defaultView` ([MUI event calendar views](https://mui.com/x/react-scheduler/event-calendar/views/)); FullCalendar offers preset list, day-grid and time-grid views from which a product picks; Zoom's mobile app offers three views where its desktop offers five ([Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060655)).
- [moderate] **Each view is one zoom level of the same data.** FullCalendar's `navLinks` makes a day or week label a link "to a view that represents the day/week" ([FullCalendar navLinks](https://fullcalendar.io/docs/navLinks)); Basecamp 3 moves the agenda to the day clicked in the grid (Signal v. Noise, above).
- [strong] **The week start follows the reader's locale or preference.** React Aria's calendar takes the week start from the locale, with `firstDayOfWeek` to override it ([React Aria calendar](https://react-aria.adobe.com/Calendar)); Basecamp sets it in personal preferences ([Basecamp](https://5.basecamp-help.com/article/1120-calendar)); `Intl.Locale.getWeekInfo()` returns the locale's first day and weekend days ([MDN getWeekInfo](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Locale/getWeekInfo)).

**Cases**
- A freelancer checks which days next month are still free → month view; the gaps show at a glance.
- A day of six timed calls → day or week view, where length and overlap show.
- A screen-reader user reviews tomorrow → the list view, as Google recommends.
- A booking two years away → a typed date field, not a calendar ([selection: date and time entry](selection.md#date-and-time-entry)).
- A product ships Day, 3 days, Week, Month, Year and List for a schedule nobody reads by the hour → month and list only.

**Accessibility**
- [required] 1.3.1 Info and Relationships (each view exposes the day an entry belongs to), 2.1.1 Keyboard (every view and every entry is reachable), 1.4.10 Reflow (a view used at 320px; WCAG exempts content that needs a two-dimensional layout, such as a grid of days, but not the controls around it).

**Build**
- [moderate] *Elements:* the month and week grids are tables of days; the list view is a list of days, each a heading with its entries in a `ul`. FullCalendar renders its month grid with `role="table"` and each day's entries with `role="list"` ([FullCalendar source, DayGridLayout](https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/daygrid/components/DayGridLayout.tsx); [DayGridCell](https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/daygrid/components/DayGridCell.tsx)).
- [weak] *ARIA and keyboard:* each view's semantics and keys are in *Semantics and keyboard* below.
- [weak] *States:* the current view is one value (`month`, `week`, `list`) held in the address (*Period navigation* below).
- [required] *Rules:* code-standard rule 1 (the markup reads in order without styles), code-standard rule 20 (each view renders on the server from its address).
- [weak] *Detail:* [code: tables for data](../../code/html-semantics.md#tables-for-data), [code: lists, description lists and figures](../../code/html-semantics.md#lists-description-lists-and-figures).

**Check**
- *Script:* could load each offered view with scripts off and assert it renders its period; assert the list view lists every entry the month view holds.
- *Judgement:* Which question does the reader bring: `when am I free`, `what is next` or `how long is this`? Does each view answer one of them?

**Sources:** Atlassian, Carbon, NN/g, Google, Zoom, Microsoft, Basecamp, Calendly, MUI, FullCalendar, React Aria and MDN as linked. Products agree on month, week, day and list; they differ on whether a year view is offered.

## The month grid and the day cell

**Use when / don't use**
- [strong] Use the month grid when the reader needs weekdays and weeks in sight: seven columns under the day names. NN/g: calendar pickers "display a full calendar month" and "show the days of the week across the top" ([NN/g, date input](https://www.nngroup.com/articles/date-input/)); APG's date picker draws the same grid ([APG date picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)), as do Carbon and Atlassian.
- [weak] Week numbers are an option, off by default. Fluent's `showWeekNumbers` adds "the week number (weeks 1 to 53) before each week row" and defaults to `false` ([Fluent calendar types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/components/Calendar/Calendar.types.ts)).

**How**
- [strong] A date picker's single month is about 240 to 320px wide: Cloudscape's grid 238 ([sizes.ts](https://github.com/cloudscape-design/components/blob/main/style-dictionary/visual-refresh/sizes.ts)), Carbon's calendar 288 ([`_date-picker.scss`](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/date-picker/_date-picker.scss)), Spectrum's single-month popover at least 320, two months 616, three 912 ([Spectrum tokens](https://unpkg.com/@adobe/spectrum-tokens@15.9.1/dist/json/variables.json)); Ant derives it from seven day cells and the padding ([panel style](https://github.com/ant-design/ant-design/blob/master/components/date-picker/style/panel.ts)).
- [strong] **Today is marked by more than colour.** Carbon calls out "Today's date" in its anatomy ([Carbon](https://carbondesignsystem.com/components/date-picker/usage/)); Fluent draws a today marker and sets `aria-current="date"` ([Fluent CalendarGridDayCell](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/components/CalendarDayGrid/CalendarGridDayCell.tsx)); FullCalendar sets the same attribute ([FullCalendar DayGridCell](https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/daygrid/components/DayGridCell.tsx)); React Aria names the cell "Today, {date}" ([React Aria strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/calendar/en-US.json)).
- [contested] **Days outside the month: shown or blank.** FullCalendar draws them by default (`showNonCurrentDates`, default `true`) ([FullCalendar showNonCurrentDates](https://fullcalendar.io/docs/showNonCurrentDates)); Carbon's anatomy labels a "Day in next/previous month" (Carbon). APG's example leaves those cells blank (APG date picker). React Aria disables a cell outside the month ([React Aria useCalendarCell](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/calendar/useCalendarCell.ts)). The project decides.
- [contested] **Six rows always, or as many as the month needs.** FullCalendar's `fixedWeekCount` defaults to `true`, always six weeks ([FullCalendar fixedWeekCount](https://fullcalendar.io/docs/fixedWeekCount)). Fluent's `showSixWeeksByDefault` defaults to `false` (Fluent calendar types). React Aria exposes `weeksInMonth` to override the locale's count (React Aria calendar). Six rows keep the grid's height from moving between months (design-standard rule 2 asks that controls do not move); the project decides.
- [strong] **Weekends can be dropped from the view.** FullCalendar's `weekends` option decides "Whether to include Saturday/Sunday columns" ([FullCalendar weekends](https://fullcalendar.io/docs/weekends)); Zoom offers a Work Week view (Zoom); Outlook lets the reader pick the work week's days (Microsoft Support); Fluent takes `workWeekDays`, Monday to Friday by default (Fluent calendar types).
- [moderate] **A compact grid marks a busy day with a dot.** Basecamp 3: "Every event or to-do that's due on a given day is represented by a dot" ([Signal v. Noise, Basecamp 3 schedule design](https://signalvnoise.com/svn3/new-in-basecamp-3-an-all-new-schedule-design/)); Fluent marks a day with a dot and adds "marked" to its name (Fluent CalendarGridDayCell; [Fluent strings](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/utils/dateFormatting/dateFormatting.defaults.ts)).

**Cases**
- Today is a filled circle in the brand colour and nothing else → keep the circle and add `aria-current="date"` and "Today" in the cell's name; colour alone fails 1.4.1.
- February fits in four rows and the page jumps when the reader moves to March → six rows, or the controls above the grid, so nothing under the pointer moves.
- A team never works weekends → drop Saturday and Sunday from the grid, as a work-week view does.
- A small month grid in a sidebar → a dot per day with entries, named "marked" or with a count; the list beside it holds the detail.

**Accessibility**
- [required] 1.4.1 Use of Color (today, weekends and busy days are not told apart by colour alone), 1.4.11 Non-text Contrast (the today marker and the dot reach 3:1), 1.3.1 (a day's weekday is programmatic, not only visual).

**Build**
- [strong] *Elements:* one cell per day, holding the day number and the full date as text. FullCalendar puts the full date in visually hidden text and hides the day number from screen readers (FullCalendar DayGridCell); React Aria names each day with the weekday, day, month and year (React Aria useCalendarCell); Fluent names it with the day, month and year (Fluent CalendarGridDayCell).
- [strong] *ARIA and keyboard:* `aria-current="date"` on today's cell. ARIA defines it as "the current date within a collection of dates such as the current date within a calendar" ([MDN aria-current](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current)); Fluent and FullCalendar ship it.
- [moderate] *States:* outside the month and weekend are attributes on the cell the stylesheet reads; FullCalendar marks a disabled day with `aria-disabled` (FullCalendar DayGridCell), React Aria with `aria-disabled` on the gridcell (React Aria useCalendarCell).
- [required] *Rules:* code-standard rule 64 (where the reader is, by `aria-current`, the look styled off the attribute), code-standard rule 15 (a count beside the date is a description, not part of its name).
- [weak] *Detail:* [code: accessible names and descriptions](../../code/accessibility.md#accessible-names-and-descriptions).

**Check**
- *Script:* could assert exactly one `aria-current="date"` per view, on the cell for today's date in the reader's time zone; that each cell's accessible name holds the weekday and the year; that the grid's height is the same for every month when six rows are chosen.
- *Judgement:* Do readers need the days outside the month, or do they only add noise?

**Sources:** NN/g, APG, Carbon, Atlassian, Fluent, FullCalendar, React Aria, Zoom, Microsoft, Basecamp and MDN as linked. They split on drawing days outside the month and on a fixed six rows, so both are `contested`.

## What an entry shows

**Use when / don't use**
- [moderate] Use an entry (an event block or chip in the cell) for anything with a date: a booking, a task due, a day off. Basecamp's calendar shows "a combined view of events and assignments" ([Basecamp](https://5.basecamp-help.com/article/1120-calendar)); Google types its events, among them out-of-office and focus time ([Google Calendar API, events](https://developers.google.com/workspace/calendar/api/v3/reference/events)).

**How**
- [strong] **An entry carries a status, and the status set is small.** iCalendar gives an event three: TENTATIVE, CONFIRMED and CANCELLED, and a to-do four: NEEDS-ACTION, COMPLETED, IN-PROCESS and CANCELLED ([RFC 5545, 3.8.1.11](https://www.rfc-editor.org/rfc/rfc5545#section-3.8.1.11)). Google's events use confirmed, tentative and cancelled ([Google Calendar API](https://developers.google.com/workspace/calendar/api/v3/reference/events)); Microsoft Graph shows an event as free, tentative, busy, out of office or working elsewhere ([Microsoft Graph event](https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0)).
- [moderate] **A status shows by pattern or shape, not colour alone.** Outlook for Mac's Scheduling Assistant shows busy times "in red", tentative ones "in red and white diagonal stripes" and working elsewhere "with a red outline" ([Microsoft Support, scheduling in Outlook for Mac](https://support.microsoft.com/en-us/office/event-scheduling-room-finder-and-rsvp-in-outlook-for-mac-410982b9-cd04-4272-8130-42b5a03dd3e7)); the status set itself follows design-standard rule 15.
- [moderate] **Colour says which calendar or project an entry belongs to.** Google stores a colour per event (`colorId`) (Google Calendar API). A legend or the entry's text names what each colour means (WCAG 1.4.1).
- [moderate] **A day with more entries than fit shows "+N more".** FullCalendar's `dayMaxEvents` caps the entries in a cell and "The rest will show up in a popover" through a +more link ([FullCalendar dayMaxEvents](https://fullcalendar.io/docs/dayMaxEvents)); Google's month view has a More button that shows all events ([Google with a screen reader](https://support.google.com/calendar/answer/6101541?hl=en)).
- [weak] **Declined or cancelled entries can be hidden.** Google has a "Show declined events" setting ([University of Michigan, Google Calendar declined events](https://teamdynamix.umich.edu/TDClient/30/Portal/KB/ArticleDet?ID=10542), a guide to Google's setting).

**Cases**
- A day booked as "maybe" and a confirmed day look the same pale blue → stripes or an outline for tentative, a solid fill for confirmed, with the word in the entry's name.
- Six projects in six hues, with no legend → a legend, or the project name in each entry; the hue alone cannot be read by everyone.
- Nine entries on one day overflow the cell → three, then "+6 more" opening the whole day.
- `Booked` on the calendar, `Reserved` in the list → one name everywhere (design-standard rule 15).

**Accessibility**
- [required] 1.4.1 Use of Color (status and project are text or pattern too), 1.4.3 Contrast (the entry's text on its fill), 2.5.8 Target Size (a "+N more" link is at least 24px).

**Build**
- [moderate] *Elements:* each entry is a list item holding a link or button to its detail; the status and project are in its text, visible or hidden. FullCalendar renders entries as list items and its more link as a control naming what it opens (`moreLinkHint`) ([FullCalendar hints](https://fullcalendar.io/docs/hints)).
- [weak] *ARIA and keyboard:* entries are focusable only when they do something; FullCalendar's `eventInteractive` makes "all events to be focusable/tabbable" ([FullCalendar accessibility](https://fullcalendar.io/docs/accessibility)).
- [moderate] *States:* the status is a data attribute from the data's status set (RFC 5545, Google), styled off the attribute; the colour a token for the calendar or project.
- [required] *Rules:* code-standard rule 12 ("+N more" renders only when there is more), code-standard rule 18 (an icon-only status carries a name), code-standard rule 15.
- [weak] *Detail:* [code: accessible names and descriptions](../../code/accessibility.md#accessible-names-and-descriptions); telling a status badge from a chip is [chips: badges, pills, chips and tags](chips.md#badges-pills-chips-and-tags-telling-them-apart).

**Check**
- *Script:* could render a day with more entries than fit and assert a "+N more" control whose N equals the hidden count; assert every entry's accessible name holds its status; screenshot in greyscale and assert statuses still differ.
- *Judgement:* Which statuses does the reader act on? Are there more than the data model has?

**Sources:** RFC 5545, Google, Microsoft, FullCalendar, Basecamp and the University of Michigan guide as linked. Google's own appearance for tentative events could not be checked and is left out.

## All-day and timed entries together

**Use when / don't use**
- [strong] An all-day entry is a date with no time, kept apart from a timed one in the data. RFC 5545: such events "have a DATE value type for the "DTSTART" property instead of the default value type of DATE-TIME" ([RFC 5545 §3.6.1](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1)); Google: "For all-day events, use start.date and end.date instead" ([Google Calendar API, create events](https://developers.google.com/workspace/calendar/api/guides/create-events)); FullCalendar's `allDay` decides whether "the event is shown in the "all-day" section of relevant views" ([FullCalendar event object](https://fullcalendar.io/docs/event-object)).

**How**
- [strong] **Week and day views give all-day entries a row at the top.** Apple: "In Day or Week view, double-click in the "all-day" section at the top of the calendar" ([Apple Calendar, all-day events](https://support.apple.com/guide/calendar/set-up-all-day-multiday-or-repeating-events-icl1018/mac)); Outlook: a free all-day event "appears at the top of each day" ([Outlook, time away](https://support.microsoft.com/office/add-your-out-of-office-event-to-the-outlook-calendar-of-others-69fe38aa-7b5f-4225-8b69-47f47092e65e)); FullCalendar's `allDaySlot` shows the "all-day" slot "at the top of the calendar", default true ([FullCalendar allDaySlot](https://fullcalendar.io/docs/allDaySlot)); Productive's time calendar keeps a top section for "entries without a defined time of day" ([Productive calendar view](https://help.productive.io/en/articles/4922018-calendar-view-in-my-time)).
- [weak] **In a month cell, all-day and multi-day entries are bars and timed ones a dot with the time.** FullCalendar's default `eventDisplay` "renders the event as a solid rectangle if it is all-day or multi-day. If a timed event, will render it with a dot" ([FullCalendar eventDisplay](https://fullcalendar.io/docs/eventDisplay)).
- [weak] **An all-day entry shows no time.** FullCalendar: with `allDay` true "the time text is not displayed with the event" ([FullCalendar event object](https://fullcalendar.io/docs/event-object)).
- [strong] **The end date is exclusive.** RFC 5545: DTEND "specifies the non-inclusive end of the event", so 28 June to 8 July is stored with an end of 9 July ([RFC 5545 §3.6.1](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1)); Google's end is "The (exclusive) end time of the event" ([Google Calendar API, events](https://developers.google.com/workspace/calendar/api/v3/reference/events)); FullCalendar's end "value is exclusive" ([FullCalendar event object](https://fullcalendar.io/docs/event-object)).
- [weak] **The all-day row overflows like a cell.** FullCalendar's `dayMaxEvents` in the all-day section "limits the section to 5 rows, including the +more link" ([FullCalendar dayMaxEvents](https://fullcalendar.io/docs/dayMaxEvents)). The "+N more" link itself is *What an entry shows* above.

**Cases**
- A Full day booking and two calls on one date in the week view → the booking in the all-day row; the calls in the grid at their times.
- A three-day booking → one entry with a start date and an exclusive end date, not three single-day entries.
- A booking from 28 June to 8 July stored with an end of 8 July → it shows a day short; the end is exclusive, so store 9 July.

**Accessibility**
- [required] 1.3.1 Info and Relationships: "all day" or the times are in the entry's text or name, not told only by bar against dot. 1.4.1 Use of Color: the bar's fill is not the only mark of an all-day entry.

**Build**
- [strong] *Elements:* a date without a time is written `<time datetime="2026-11-23">`, a timed one `<time datetime="2026-11-23T09:00">` ([WHATWG, the time element](https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-time-element); the element itself is *Semantics and keyboard* below); the all-day row comes before the timed entries in the DOM, as it does on screen (code-standard rule 2).
- [strong] *States:* all-day is a property of the entry's data, as RFC 5545's DATE value, Google's `start.date` and FullCalendar's `allDay` are (sources above); the markup carries it as an attribute (`data-all-day`) the stylesheet reads (beyond code-standard rule 9, which maps a component's variant axes to attributes).
- [required] *Rules:* code-standard rule 2 (DOM order is reading order).

**Check**
- *Script:* could render a day with an all-day and a timed entry and assert the all-day one comes first in the DOM, carries "all day" in its name, and has a date-only `datetime`; store a multi-day entry and assert its end is the day after the last.
- *Judgement:* can a reader of the month tell the whole-day entries from the timed ones without colour?

**Sources:** RFC 5545, Google's API, Apple, Outlook, FullCalendar and WHATWG as linked. How Google and Apple draw a month cell is not described in either's help; the month-cell item rests on FullCalendar alone.

## Period navigation

**Use when / don't use**
- [strong] Every calendar view has Previous, Next and a way back to today. Google: arrows "to move to recent dates in the past or future" and "click Today" ([Google](https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop)); Zoom: "Next to Today, click the back arrow" ([Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060655)); Fluent ships a "Go to today" link ([Fluent strings](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/utils/dateFormatting/dateFormatting.defaults.ts)); FullCalendar's toolbar has prev, next and today.
- [moderate] A `go to date` control when readers jump far. Google's `g` goes "to a specific date" ([Google keyboard shortcuts](https://support.google.com/calendar/answer/37034?hl=en&co=GENIE.Platform%3DDesktop)); Zoom opens a date list from the current date (Zoom).

**How**
- [strong] **The period heading names what is on screen and is a heading.** FullCalendar's title is `role="heading"` with `aria-level` from `headingLevel` ([FullCalendar ToolbarSection](https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/component/ToolbarSection.tsx)); APG's month is an `h2` with `aria-live="polite"` ([APG date picker dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)); React Aria announces the visible range when it changes ([React Aria useCalendarBase](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/calendar/useCalendarBase.ts)).
- [strong] **Previous and Next step one period of the current view and name it.** FullCalendar names them "Previous $0" and "Next $0", the unit filled in ([FullCalendar hints](https://fullcalendar.io/docs/hints)); Fluent "Previous month" and "Next month" (Fluent strings); React Aria "Previous" and "Next" ([React Aria strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/calendar/en-US.json)).
- [weak] **Today is disabled while today is on screen.** FullCalendar enables it only when the range does not contain today ([FullCalendar CalendarDataManager](https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/reducers/CalendarDataManager.ts)). Its label is "Today" in a day view and "This $0" otherwise (FullCalendar hints).
- [strong] **A period out of range is disabled, not hidden.** FullCalendar: with a `validRange`, "The prev/next buttons in the headerToolbar will be grayed out" ([FullCalendar validRange](https://fullcalendar.io/docs/validRange)); React Aria disables Previous and Next past `minValue` and `maxValue` (React Aria useCalendarBase); Fluent "will not allow navigation to" a date before `minDate` ([Fluent calendar types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-calendar-compat/library/src/components/Calendar/Calendar.types.ts)). Design-standard rule 5 says the same of any choice.
- [moderate] **Past periods stay reachable by the same controls.** Basecamp 3 dropped its separate "Looking back" tab for the grid's own navigation ([Signal v. Noise, Basecamp 3 schedule design](https://signalvnoise.com/svn3/new-in-basecamp-3-an-all-new-schedule-design/)); Calendly shows upcoming and past meetings "on the same page" ([Calendly, the new calendar page](https://calendly.com/help/introducing-the-new-calendar-page)).
- [contested] **The view switch: tabs or toggles, or a menu.** FullCalendar makes two or more view buttons a `tablist` of tabs, and a lone view button a toggle with `aria-pressed` (FullCalendar ToolbarSection); Basecamp shows toggles ([Basecamp](https://5.basecamp-help.com/article/1120-calendar)). Google and Zoom put the views in a menu at the top right (Google; Zoom). Design-standard rule 4 departs from neither: up to four views are segmented, more a menu.
- [moderate] **Keyboard shortcuts for views and periods.** Google: `t` for today, `n` and `p` for the next and previous period, `d`, `w`, `m`, `y` and `a` for the views ([Google with a screen reader](https://support.google.com/calendar/answer/6101541?hl=en); Google keyboard shortcuts). APG's date picker uses Page Up and Page Down for months (APG date picker dialog).
- [required] **The view and period are in the address.** A calendar's view and date are the state of a list, which code-standard rule 67 puts in the URL; a reload, Back and a shared link reopen the same period ([ux: state persistence and restore](../design/ux.md#state-persistence-and-restore)).

**Cases**
- The heading reads `November` while the week view shows 30 Nov to 6 Dec → `30 Nov – 6 Dec 2026`; the heading names the range on screen.
- Next is an arrow with no name → `Next month` or `Next week`, following the view.
- A booking calendar opens 60 days ahead and Next keeps working past day 60 into empty months → Next disabled at the last bookable month.
- A reload returns to this month after the reader paged to March → put the view and date in the address.
- Today is pressed while today is already in view and nothing happens → disable it in that state, as FullCalendar does, or let it move focus to today.

**Accessibility**
- [required] 2.4.6 Headings and Labels (the period heading names the range), 4.1.2 Name, Role, Value (icon-only Previous and Next have names; the selected view is exposed), 4.1.3 Status Messages (the new period is announced), 2.1.1 Keyboard.

**Build**
- [strong] *Elements:* Previous, Next and Today are `button`s, or links to the period's address; the heading is a real heading. FullCalendar uses `button type="button"` with `aria-label` from its hints (FullCalendar ToolbarSection).
- [strong] *ARIA and keyboard:* the heading in a polite live region, or an announcement on change (APG, React Aria); the view switch as tabs with `aria-selected` or toggles with `aria-pressed` (FullCalendar); the menu form is a menu button ([code: menus, menu buttons and toolbars](../../code/accessibility.md#menus-menu-buttons-and-toolbars)).
- [required] *States:* `disabled` on Previous or Next at the end of the range (code-standard rule 9: disabled is the control's own; code-standard rule 62 for a link, which drops its `href`); view and date as query parameters (code-standard rule 67).
- [required] *Rules:* code-standard rule 18 (icon-only buttons are named), code-standard rule 14 (focus stays on Previous or Next after the swap), code-standard rule 20 (a period's address renders without script), code-standard rule 21 (a modified click on a period link opens a tab).
- [weak] *Detail:* [code: state in the address and history](../../code/javascript.md#state-in-the-address-and-history), [code: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages), [code: keyboard shortcuts](../../code/accessibility.md#keyboard-shortcuts); walking long lists by page is [pagination](pagination.md).

**Check**
- *Script:* could press Next and assert the heading's text changes and is announced, focus stays on Next, and the address holds the new date; at the end of the valid range assert Next is disabled, not removed; reload and assert the same view and period.
- *Judgement:* How far ahead and back does the reader need to go? Is that range stated by the disabled controls?

**Sources:** Google, Zoom, Basecamp, Calendly, Fluent, FullCalendar, React Aria and APG as linked. They differ on the view switch's form and on disabling Today; design-standard rule 4 picks the form by count.

## The period header: order, grouping and style

How the period heading, Previous and Next, and Today are laid out in one row. What each control does, and its accessible name, is [*Period navigation*](#period-navigation).

**What good looks like**
- [contested] **A full calendar view: the heading first, or Today first.** At the end: FullCalendar v6's default toolbar is `{ start: 'title', center: '', end: 'today prev,next' }` ([FullCalendar v6 headerToolbar](https://legacy.fullcalendar.io/v6/headerToolbar)); Apple: "Click the Today button in the top right" ([Apple Calendar for Mac](https://help.apple.com/calendar/mac/10.11/en.lproj/icl1010.html)); Clockify's timesheet: "Switch to a different week using the date navigation in the top-right corner" ([Clockify timesheet](https://clockify.me/help/time-tracking/timesheet-view)). At the start: Outlook: "We've moved Today to a new spot in the top left corner so it's closer to the calendar" ([Outlook new look](https://support.microsoft.com/en-us/office/outlook-calendar-has-a-new-look-1c04e438-d84a-44fc-a404-170c9007e65c)). MUI X's scheduler, in beta, puts its label first and the controls at the end ([MUI X Scheduler HeaderToolbar](https://github.com/mui/mui-x/blob/master/packages/x-scheduler/src/event-calendar/header-toolbar/HeaderToolbar.tsx)). The project decides.
- [contested] **A date picker's month: between the arrows, or first with both arrows at the end.** React Aria's example header is Previous, `CalendarHeading`, Next ([React Aria starter Calendar](https://github.com/adobe/react-spectrum/blob/main/starters/docs/src/Calendar.tsx)); Atlassian's header spreads the arrows either side of its heading ([`@atlaskit/calendar` header](https://unpkg.com/@atlaskit/calendar@19.6.1/dist/es2019/internal/components/header.js)); Polaris's DatePicker puts its arrows at the edges, `justify-content:space-between` ([Polaris DatePicker CSS](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/DatePicker/DatePicker.module.css)). MUI's label takes `marginRight: 'auto'`, so both arrows sit at the end ([MUI PickersCalendarHeader](https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/PickersCalendarHeader/PickersCalendarHeader.tsx)), as Material 3's `MonthsNavigation` does with `Arrangement.SpaceBetween` ([Compose DatePicker](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/DatePicker.kt)). The project decides.

**How**
- [moderate] **In a full view, Previous and Next sit together, beside Today.** FullCalendar: "Values separated by a comma will be displayed adjacently", as `prev,next` is, with Today "a small gap" before them (FullCalendar v6 headerToolbar); Apple: "Use the arrows beside Today" (Apple Calendar for Mac); Zoom: "Next to Today, click the back arrow" ([Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060655)). Whether Today comes before or after the arrows differs: before in FullCalendar, after in MUI X's beta scheduler.
- [strong] **The arrows are quiet icon buttons.** React Aria's example uses `variant="quiet"` (React Aria starter Calendar), as React Spectrum's `isQuiet` does; Atlassian's are `appearance: "subtle"` (`@atlaskit/calendar` header); Polaris's are `variant="tertiary"` ([Polaris DatePicker](https://github.com/Shopify/polaris-react-archive/blob/main/polaris-react/src/components/DatePicker/DatePicker.tsx)); MUI's are borderless `IconButton`s (MUI PickersCalendarHeader); Material 3's are `IconButtonWithTooltip` (Compose DatePicker). FullCalendar splits: its Monarch theme gives icon buttons `border border-transparent`, its Classic theme borders them and joins the pair ([FullCalendar Monarch theme](https://github.com/fullcalendar/fullcalendar/blob/main/packages/preact/src/themes/monarch/index.tsx)).
- [contested] **Today outlined or as text.** FullCalendar's Monarch gives text buttons a visible border, `border border-(--fc-monarch-strong-border)` (FullCalendar Monarch theme); MUI X's beta scheduler uses MUI's default `Button`, a text button (MUI X Scheduler HeaderToolbar). The project decides.
- [weak] **On a narrow screen the row wraps.** FullCalendar's toolbar is `flex flex-row flex-wrap items-center justify-between gap-3` (FullCalendar Monarch theme). MUI X's beta scheduler also wraps, and below a 550px container width hides the label and turns Today into "an icon button replacing the expanded text button" (MUI X Scheduler HeaderToolbar).

**Cases**
- A row of Today, Previous, Next, then a large heading → Outlook's order; FullCalendar, Apple and Clockify put the heading first and the controls at the end. The project decides (above).
- Arrows drawn as bordered buttons beside a bordered Today → quiet arrows; Today outlined or as text is the project's call (above).

**Accessibility**
- [required] 1.3.2 and 2.4.3: the DOM order of heading and controls matches the row's visual order (code-standard rule 2); the heading, names and announcements are [*Period navigation*](#period-navigation).

**Build**
- [moderate] *Elements:* in a full view, the heading, a group holding Previous and Next, and Today (FullCalendar, Apple and Zoom, above).
- [weak] The row wraps on a narrow screen (FullCalendar, above).
- [required] *Rules:* code-standard rule 2 (DOM order is reading order).
- [weak] *Detail:* [code: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages) for announcing the new period.

**Check**
- *Script:* could assert the heading and controls keep DOM order equal to visual order, Previous and Next are adjacent, and the row wraps without overlap at 320px.
- *Judgement:* does the order the project chose read clearly, and are the arrows quieter than the heading?

**Sources:** FullCalendar (v6 docs, v7 source and themes), MUI X (date pickers, and the scheduler in beta, weighed low), React Aria and React Spectrum source (one origin), Atlassian's calendar build, Polaris (archived source), Compose Material 3 source, and Apple's (10.11), Outlook's, Clockify's and Zoom's help, each read raw. Not opened or silent: Google's help gives no toolbar layout; Harvest's help refused automated reads; Toggl, Notion Calendar and Linear gave no period-navigation text; Primer and Ant Design ship no such header.

## Calendars on small screens

**Use when / don't use**
- [moderate] On a phone, offer the list and narrow time views; drop the wide ones. Zoom's mobile calendar offers Agenda, Day and 3 Day, where its desktop adds Week and Month ([Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060655)); Google's Android app names Schedule and Month ([Google Calendar on Android](https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DAndroid)).

**How**
- [moderate] **Swipe moves between periods, beside the buttons.** Zoom: "Swipe right to view previous scheduled meetings" (Zoom); Google: "swipe left or right" to change months ([Google Calendar on Android](https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DAndroid)).
- [moderate] **A compact month opens from the heading.** Google: "In the top left, tap the month name" to open the month ([Google Calendar on Android](https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DAndroid)); Zoom: "tap the down arrow to show the calendar, then tap the date" (Zoom).
- [weak] **A phone's month view chooses how much each day shows.** Apple's iPhone month view offers Compact ("a single bar indicator for the events on each day"), Stacked, Details ("Show event titles") and List ([Apple, change how you view events](https://support.apple.com/guide/iphone/change-how-you-view-events-iphfd1054569/ios)).
- [moderate] **`Jump to today` stays in reach.** Google's Android app puts it at the top right (Google on Android); Zoom keeps Today next to the arrows (Zoom).

**Cases**
- A seven-column month on a 360px screen with entry titles cut to two letters → dots in the month and the list for detail, or the list view alone.
- Periods change only by swipe → keep Previous and Next buttons too; a swipe has no keyboard or single-pointer path of its own.

**Accessibility**
- [required] 2.5.1 Pointer Gestures (a swipe has a single-pointer alternative: the Previous and Next buttons), 1.4.10 Reflow (the controls and the list fit 320px), 2.5.8 Target Size.

**Build**
- [weak] *Elements:* the same views at every width, with the switch offering fewer at narrow widths, as Zoom's mobile app does (Zoom).
- [required] *ARIA and keyboard:* a swipe calls the same handler as Previous and Next, so both change the period one way (code-standard rule 36).
- [required] *States:* the view offered at a width is a default; an address that names a view keeps it, since a view the reader chose is not changed silently (design-standard rule 18).
- [required] *Rules:* code-standard rule 36 (one implementation for button and swipe), code-standard rule 54 (breakpoints written one way).
- [weak] *Detail:* [code: container queries](../../code/responsive.md#container-queries), [code: tables on small screens](../../code/responsive.md#tables-on-small-screens), [tables: responsive tables](tables.md#responsive-tables).

**Check**
- *Script:* could load the calendar at 320px and assert no horizontal scroll outside the grid, Previous and Next present, and targets at least 24px.
- *Judgement:* At phone width, which view answers the reader's usual question?

**Sources:** Zoom, Google and Apple as linked. Zoom and Google narrow the views on mobile and keep a list; neither documents a breakpoint.

## Empty periods

**Use when / don't use**
- [moderate] Show an empty period as empty days, not as an error. Basecamp 3's grid made free time visible: "Now you can see gaps in time" ([Signal v. Noise, Basecamp 3 schedule design](https://signalvnoise.com/svn3/new-in-basecamp-3-an-all-new-schedule-design/)). A list view with nothing in its range says so: FullCalendar shows "No events to display" ([FullCalendar list view](https://fullcalendar.io/docs/list-view)).

**How**
- [weak] **An empty list offers the next thing.** Basecamp: with no events in the next 7 days, "you'll see a message with the option to view all future events" ([Basecamp](https://5.basecamp-help.com/article/1120-calendar)).
- [weak] **A list can skip empty days.** MUI's agenda can hide them; it then "only lists the days of that month that have events" ([MUI views](https://mui.com/x/react-scheduler/event-calendar/views/)).

**Cases**
- An empty week shows a full-screen illustration over the grid → the grid with empty days; free days are the answer the reader came for.
- A list for next week reads `No events` and stops → `Nothing next week` with a link to the next period that has entries.

**Accessibility**
- [required] 4.1.3 Status Messages (an empty result after a period change is announced), 1.3.1 (the empty message is text, not an image).

**Build**
- [weak] *Elements:* an empty grid is the same table with empty cells (Signal v. Noise); an empty list is one message where the list would be (FullCalendar list view).
- [required] *ARIA and keyboard:* the message goes into the live region that persists across swaps (code-standard rule 14).
- [required] *States:* the server renders the empty message from the period's data (code-standard rule 20).
- [required] *Rules:* code-standard rule 12, code-standard rule 14.
- [weak] *Detail:* [feedback: empty states](feedback.md#empty-states), [ux: empty states](../design/ux.md#empty-states).

**Check**
- *Script:* could load a period with no entries and assert the grid keeps its cells and the list shows one message; load a period with entries and assert no message.
- *Judgement:* Is "empty" good news here (free days) or a gap to fill?

**Sources:** Basecamp, FullCalendar and MUI as linked.

## Absence calendars

**Use when / don't use**
- [weak] Use a month grid of absences (leave, sickness, public holidays, half days) when a team asks who is away and when; one person's balance or a request form is not a calendar. Timetastic marks leave types and public holidays on its calendar and wallchart ([Timetastic, calendar and wallchart icons](https://help.timetastic.co.uk/en/articles/13193335-calendar-and-wallchart-icons-symbols)); SAP's UI5 calendar takes typed `specialDates` "to visualize special days" ([OpenUI5 Calendar.js](https://raw.githubusercontent.com/SAP/openui5/master/src/sap.ui.unified/src/sap/ui/unified/Calendar.js)). The grid itself, with today and the weekend columns, is *The month grid and the day cell* above.

**How**
- [weak] **Past days stay readable.** FullCalendar tells each day cell whether it `isPast`, `isFuture` or `isToday` ([FullCalendar day-cell render hooks](https://fullcalendar.io/docs/day-cell-render-hooks)), so the past can be styled apart. A past absence is still a fact the reader checks (who was off last week), so a muted past keeps its text at 4.5:1 or more; only an inactive control is exempt (*Accessibility* below).
- [weak] **A holiday is marked apart from a non-working day.** UI5 warns that weekly non-working days and dated ones such as "national holidays" are "visualized the same" (OpenUI5 Calendar.js), so a holiday falling where the cell is already grey disappears into it. UI5 gives a day a `type` and a `secondaryType` of `NonWorking` to show both; Timetastic gives holidays their own mark: "The striped calendar icon shows public holidays" (Timetastic). The holiday's name is in the cell's text or name, not only in its fill.
- [weak] **A half day takes half the cell.** Sage People draws "triangles from the top left corner for the first half of the day" and "from the bottom right corner for the last half of the day"; without that set-up "partial days are displayed as a diagonal lozenge on the day" ([Sage People, partial day absences](https://help-people.sage.com/Content/SP_Time/Time_PartialDayDisplayInCalendar.htm)). Two halves of different types then share one cell, each with its own mark.
- [weak] **More absences than fit show a count that opens on click.** DevExtreme's overflow indicator is clicked "to display remaining appointments in a tooltip" ([DevExtreme appointment collector](https://js.devexpress.com/jQuery/Documentation/Guide/UI_Components/Scheduler/Appointments/Appointment_Collector/)). The count itself is *What an entry shows* above.
- [weak] **The detail opens on click or tap, never on hover alone.** NN/g: tooltips "are not normally available on touchscreens" and "Important information should always be on the page" ([NN/g, tooltip guidelines](https://www.nngroup.com/articles/tooltip-guidelines/)). Who is away, the type and the half are in the cell or one click away.
- [weak] **Each absence type has an icon or pattern as well as a colour, and a legend names them.** Timetastic: "Any of these icons are assignable to leave types" (Timetastic); UI5's `CalendarLegend` "Displays special dates colors with their corresponding description", with Today, Selected, Working Day and Non-Working Day as its standard items ([OpenUI5 CalendarLegend.js](https://github.com/SAP/openui5/blob/master/src/sap.ui.unified/src/sap/ui/unified/CalendarLegend.js)). The Analysis Function warns that with a legend "users have to match labels to data using colour alone" ([Analysis Function, charts checklist](https://analysisfunction.civilservice.gov.uk/policy-store/charts-a-checklist)), so the legend is the key to icons and patterns, not to colours alone. Charts prefer direct labels ([data visualisation: simplicity](data-visualisation.md#simplicity)); a full-size cell can name the person or type directly, a compact one leans on the legend.

**Cases**
- A bank holiday falls on a day the grid already greys as non-working, and nobody sees it → a holiday mark and its name in the cell, over the non-working fill.
- Two people are off on Friday, one in the morning and one in the afternoon, in a small cell → a triangle per half, each with its type's icon or pattern, and both names in the cell's accessible name.
- Six people are off the same day → three shown and "+3 more", opening the full list on click or tap.
- Past weeks are faded to light grey text → keep the fade on the fill, the text at 4.5:1.
- Leave types told apart by pastel fills and a colour-swatch legend → an icon or pattern per type, the legend naming each.

**Accessibility**
- [required] 1.4.1 Use of Color: colour is not "the only visual means of conveying information" ([WCAG Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)), so types, holidays and halves carry an icon, pattern, shape or text. 1.4.3 Contrast: only "part of an inactive user interface component" and decoration are exempt ([WCAG Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)), and a past day's text is neither. 1.4.13 Content on Hover or Focus: a detail popover is dismissible, hoverable and persistent ([WCAG Understanding 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)). Colour independence in general is [accessibility: colour independence and contrast](../design/accessibility.md#colour-independence-and-contrast).

**Build**
- [weak] *Elements:* each absence is a list item in the day's cell, its text naming the person, the type and which half of the day; a holiday is text in the cell too. The legend is a list of icon or pattern with its name, beside the grid.
- [weak] *States:* past, non-working, holiday and half are separate attributes on the cell or entry, so a day can be both non-working and a holiday, as UI5's `secondaryType` allows (OpenUI5 Calendar.js).
- [required] *Rules:* code-standard rule 12 (as under *What an entry shows*), code-standard rule 15 (the count is a description of the day, not part of its name).
- [weak] *Detail:* [data visualisation: colour-vision deficiency](data-visualisation.md#colour-vision-deficiency).

**Check**
- *Script:* could assert that every holiday cell carries the holiday's name in text; that past-day text meets 4.5:1; that each leave type in the legend has an icon or pattern and not only a swatch; that the overflow opens on click and on Enter.
- *Judgement:* Can the reader find a holiday that falls on a weekend? Can a reader with no colour vision tell a morning off from sick leave?

**Sources:** OpenUI5 (Calendar, CalendarLegend), Timetastic, Sage People, FullCalendar, DevExtreme, NN/g, the Analysis Function and WCAG as linked. Could not be opened: SAP's Fiori Calendar guidelines (403) and SAP Note 2634496 (404 to an unauthenticated reader); the UI5 source stands in for the first and the second is left out. Carbon's legend guidance is on [data visualisation: simplicity](data-visualisation.md#simplicity), not restated. GOV.UK's guidance is the Analysis Function's checklist above.

## Semantics and keyboard

**Use when / don't use**
- [strong] **A calendar for choosing a date is a grid widget.** APG's date picker marks the `table` as a `grid`, so rows and cells take `row` and `gridcell` (APG date picker); React Aria gives its grid `role="grid"` and its cells `gridcell` (React Aria useCalendarCell); Fluent's cells are `gridcell` (Fluent CalendarGridDayCell).
- [moderate] **A calendar that is read, not chosen from, is a table.** APG's table is "a static tabular structure", "not an interactive widget" ([APG table pattern](https://www.w3.org/WAI/ARIA/apg/patterns/table/)), and its grid is for tabular information that is "editable or interactive" ([APG grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)); FullCalendar's month is `role="table"` with `role="cell"` cells and the entries as lists (FullCalendar DayGridLayout; DayGridCell).

**How**
- [strong] **In a grid, one Tab stop and arrows between days.** APG's grid: "Only one of the focusable elements contained by the grid is included in the page tab sequence" (APG grid pattern). APG's date picker keys: arrows by day and week, Home and End to the week's ends, Page Up and Page Down by month, with Shift by year (APG date picker); React Aria handles the same keys (React Aria useCalendarGrid).
- [contested] **Which way Page Up goes.** APG: "Changes the grid of dates to the previous month" ([APG date picker](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/)). MUI's calendar sends it to the next month: `case 'PageUp': focusDay(adapter.addMonths(day, 1))` ([MUI DayCalendar source](https://github.com/mui/mui-x/blob/master/packages/x-date-pickers/src/DateCalendar/DayCalendar.tsx)). The project decides.
- [contested] **Disabled dates in focus order, or skipped.** Atlassian: "Disabled dates appear in the focus order, but can't be selected" ([Atlassian](https://atlassian.design/components/calendar/usage)). Fluent makes an out-of-range day focusable only when `allFocusable` is set (Fluent CalendarGridDayCell). The project decides.
- [strong] **Each day's name is the full date with its state.** React Aria: weekday, day, month and year, then "Today" and "selected" ([React Aria strings](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/intl/calendar/en-US.json)); Atlassian: on focus, "the full date (day, month and year) will be announced" (Atlassian); Fluent appends "marked" to a marked day (Fluent strings).
- [contested] **Day-name headers: read with their full name, or hidden.** APG's `th` has an `abbr` with "the full spelling of the name of the day" (APG date picker). React Aria hides the headers from screen readers, since each cell's name holds the weekday ([React Aria useCalendarGrid](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/calendar/useCalendarGrid.ts)). The project decides.
- [weak] **The date in an entry or cell is machine-readable.** HTML's `time` element carries a `datetime` value beside the text ([WHATWG, the time element](https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-time-element)).

**Cases**
- A month of events built as a `grid` with every cell a Tab stop → a table, entries as links; or a grid with one Tab stop, not both.
- A screen reader hears `22` on a day → `Sunday, 22 November 2026, today`.
- Page Down changes the month but focus stays on a cell now hidden → move focus to the same day in the new month, or the last day if it does not exist (APG).

**Accessibility**
- [required] 1.3.1 Info and Relationships (each day's weekday and month are programmatic), 2.1.1 Keyboard, 2.4.3 Focus Order, 2.4.7 Focus Visible, 4.1.2 Name, Role, Value (a day's selected and disabled states are exposed).

**Build**
- [strong] *Elements:* `table` with `th` day names and a cell per day; a picker adds `role="grid"` and a `button` per day; an event calendar keeps the native table (APG; FullCalendar).
- [strong] *ARIA and keyboard:* roving `tabindex` in a grid; `aria-selected` only on the selected date (APG date picker); `aria-current="date"` on today; `aria-disabled` on a day that cannot be chosen.
- [moderate] *States:* selected, today, disabled and outside the month as ARIA states or data attributes the stylesheet reads; React Aria exposes `data-disabled` and `data-unavailable` (React Aria calendar).
- [required] *Rules:* code-standard rule 9 (disabled is the control's own), code-standard rule 64 (`aria-current`), code-standard rule 2 (DOM order is reading order: weeks in rows, days in order), code-standard rule 66 (one focus ring).
- [weak] *Detail:* [code: composite widgets and roving tabindex](../../code/accessibility.md#composite-widgets-and-roving-tabindex), [code: selection controls past the native set](../../code/accessibility.md#selection-controls-past-the-native-set), [code: tables for data](../../code/html-semantics.md#tables-for-data).

**Check**
- *Script:* could assert one Tab stop in a grid calendar, arrow keys moving focus by day and week, Page Down changing the heading, every day cell named with weekday and year, and at most one `aria-selected`.
- *Judgement:* Does the reader choose a date here, or read what is on it?

**Sources:** APG, React Aria, Fluent, Atlassian, FullCalendar and WHATWG as linked. They split on whether disabled dates take focus.
