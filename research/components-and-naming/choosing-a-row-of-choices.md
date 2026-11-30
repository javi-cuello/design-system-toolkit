# Choosing a row of choices

Tabs, segmented controls, toggle groups, button groups, chips, radios and checkboxes can all be drawn as one row of labels. Which one a screen needs, decided by what the choice does rather than by how it looks.

A form asks how a project is billed, by the day or by the hour. The designer draws the two options as a joined pill with one half filled, because the same pill already switches the calendar between Week and Month a screen away. The developer builds it from the component called Segmented control. The person picks Hour, leaves the page without pressing Save, and the project stays billed by the day. Nothing on the screen said the pill waited for Save; the identical pill elsewhere never did.

## What this answers

- [Two questions decide](#two-questions-decide): which two facts about a choice pick the control.
- [Link tabs and panel tabs](#link-tabs-and-panel-tabs): when tabs are navigation and when they are a panel switch.
- [The segmented control](#the-segmented-control): what it is for, how many segments, one choice or several, full width or hugging.
- [Tabs, segments or radios](#tabs-segments-or-radios): telling three identical-looking rows apart.
- [Toggle-button groups](#toggle-button-groups): several options on or off at once.
- [Button groups and split buttons](#button-groups-and-split-buttons): rows that act rather than choose.
- [Chips by kind](#chips-by-kind): filter, choice, input, assist and suggestion chips.
- [Filter, choice or checkbox chips](#filter-choice-or-checkbox-chips): three rows of rounded labels.
- [Radios and checkboxes, drawn differently](#radios-and-checkboxes-drawn-differently): stacked, inline, tiles, chips and joined rows in a form.
- [Five real cases](#five-real-cases): a weekday picker, a theme switch, a view switch, a list filter and a billing choice.

Then the [cheat sheet](#cheat-sheet) and [the short version](#the-short-version).

---

## Two questions decide

The control follows from two facts about the choice: what it does, and whether it applies the moment it is touched or waits for the form to be saved.

The billing pill failed on the second fact. A view switch applies at once; a billing choice waits for Save. The two jobs got one look, so the look promised the wrong thing in one of the two places.

Here are five rows that a designer could draw identically, each with a different job.

<svg role="img" viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Five rows of three labels drawn alike: link tabs Overview, Files, Settings; panel tabs Details, History, Comments; a segmented control List, Board, Calendar; filter chips Open, Draft, Closed; a button group Edit, Duplicate, Archive. Each row is labelled with what it does.</title><rect width="640" height="300" fill="#f7f8fa"/><g fill="#1f2937"><text x="20" y="38">Goes to another page</text><text x="20" y="96">Shows another panel</text><text x="20" y="154">Shows the same content another way</text><text x="20" y="212">Narrows a list</text><text x="20" y="270">Runs an action</text></g><g fill="#fff" stroke="#9aa1ab"><rect x="300" y="18" width="100" height="32" rx="6"/><rect x="400" y="18" width="100" height="32" rx="6"/><rect x="500" y="18" width="100" height="32" rx="6"/><rect x="300" y="76" width="100" height="32" rx="6"/><rect x="400" y="76" width="100" height="32" rx="6"/><rect x="500" y="76" width="100" height="32" rx="6"/><rect x="300" y="134" width="100" height="32" rx="6"/><rect x="400" y="134" width="100" height="32" rx="6"/><rect x="500" y="134" width="100" height="32" rx="6"/><rect x="300" y="192" width="100" height="32" rx="6"/><rect x="400" y="192" width="100" height="32" rx="6"/><rect x="500" y="192" width="100" height="32" rx="6"/><rect x="300" y="250" width="100" height="32" rx="6"/><rect x="400" y="250" width="100" height="32" rx="6"/><rect x="500" y="250" width="100" height="32" rx="6"/></g><g fill="#1f2937" text-anchor="middle"><text x="350" y="39">Overview</text><text x="450" y="39">Files</text><text x="550" y="39">Settings</text><text x="350" y="97">Details</text><text x="450" y="97">History</text><text x="550" y="97">Comments</text><text x="350" y="155">List</text><text x="450" y="155">Board</text><text x="550" y="155">Calendar</text><text x="350" y="213">Open</text><text x="450" y="213">Draft</text><text x="550" y="213">Closed</text><text x="350" y="271">Edit</text><text x="450" y="271">Duplicate</text><text x="550" y="271">Archive</text></g></svg>

The rows are the same shape, and that is the whole difficulty: nothing in the drawing says which one navigates, which one filters and which one acts.

The first question sorts the rows into five jobs. A choice can go somewhere (link tabs), show a different panel of the same thing (panel tabs), show the same content another way (a segmented control), narrow a list (filter chips), or run an action (buttons). A sixth job, setting a value the form saves, belongs to radios and checkboxes.

The second question splits the value-setting job off from the rest. Radios and checkboxes promise that nothing happens until the form is submitted; a segmented control and a filter chip promise the opposite. [Nielsen Norman Group's checkbox and radio guidelines](https://www.nngroup.com/articles/checkboxes-vs-radio-buttons/) put it as a rule: a change of setting takes effect only when the person presses the command button. [Primer's segmented control guidance](https://raw.githubusercontent.com/primer/design/main/content/components/segmented-control.mdx) draws the same line from the other side: a segmented control applies at once, while radio selections are saved by submitting the form.

For the developer: the line is also in HTML. A form sends the value of every checked radio and checkbox, and skips every button that did not submit it ([HTML, constructing the form data set](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#constructing-the-form-data-set)). A pressed toggle button holds a state the screen can see and the form never sends.

Ask both questions before choosing a component, and only then choose its look. **The job and the timing pick the control; the look is a second, smaller decision.** *Weight: strong.* Primer, NN/g and the HTML specification each draw the timing line, and the job split is in every system below.

---

## Link tabs and panel tabs

Tabs that change the address are links; tabs that only swap a panel on the page are a tab list, and the two are different components with the same look.

A project page has Overview, Files and Settings along the top. When Files is chosen, the address changes to `/projects/42/files`, and Back returns to Overview. A record page has Details, History and Comments; choosing History swaps the panel below and the address stays put.

<svg role="img" viewBox="0 0 640 220" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Left: link tabs Overview, Files, Settings under an address bar reading /projects/42/files, Files underlined. Right: panel tabs Details, History, Comments with History underlined over a panel listing two history entries, the address unchanged.</title><rect width="640" height="220" fill="#f7f8fa"/><text x="20" y="24" fill="#1f2937" font-weight="600">Link tabs</text><rect x="20" y="36" width="280" height="24" rx="4" fill="#fff" stroke="#9aa1ab"/><text x="30" y="53" fill="#4b5563">/projects/42/files</text><g fill="#1f2937"><text x="20" y="90">Overview</text><text x="104" y="90" font-weight="600">Files</text><text x="160" y="90">Settings</text></g><line x1="20" y1="100" x2="300" y2="100" stroke="#c4c8cf"/><line x1="100" y1="100" x2="142" y2="100" stroke="#1f2937" stroke-width="3"/><text x="20" y="130" fill="#4b5563">A page of its own: Back and</text><text x="20" y="148" fill="#4b5563">a shared link both restore it.</text><text x="340" y="24" fill="#1f2937" font-weight="600">Panel tabs</text><rect x="340" y="36" width="280" height="24" rx="4" fill="#fff" stroke="#9aa1ab"/><text x="350" y="53" fill="#4b5563">/records/7</text><g fill="#1f2937"><text x="340" y="90">Details</text><text x="410" y="90" font-weight="600">History</text><text x="482" y="90">Comments</text></g><line x1="340" y1="100" x2="620" y2="100" stroke="#c4c8cf"/><line x1="406" y1="100" x2="462" y2="100" stroke="#1f2937" stroke-width="3"/><rect x="340" y="112" width="280" height="80" fill="#fff" stroke="#c4c8cf"/><text x="352" y="138" fill="#1f2937">Status changed to Approved</text><text x="352" y="164" fill="#1f2937">Owner changed to Rosa Díaz</text></svg>

The two look the same and behave differently. The left row changes where the person is, so Back, a bookmark and a shared link all work. The right row changes what is shown on one page, so it moves with the arrow keys and keeps the person in place.

Systems disagree on whether the left row should exist at all. [Primer's underline nav](https://raw.githubusercontent.com/primer/design/main/content/components/underline-nav.mdx) is exactly that row, a set of links with `aria-current`, and its separate underline panels component handles tabs that leave the address alone. [Atlassian's tabs](https://atlassian.design/components/tabs/usage) and the [GOV.UK tabs component](https://raw.githubusercontent.com/alphagov/govuk-design-system/main/src/components/tabs/index.md) treat tabs as content switchers on one page and send page-to-page movement to navigation.

Both sides agree on what tabs never do. [Carbon's tabs guidance](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/tabs/usage.mdx) sends two jobs elsewhere: showing the same content in another format, and filtering it. Both go to its content switcher, Carbon's segmented control.

Take an illustrative misuse: All, Open and Closed drawn as tabs over one table of issues.

<svg role="img" viewBox="0 0 640 210" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Left, misuse: tabs All, Open, Closed above one issue table. Right, fix: the same table under a filter bar holding a segmented control All, Open, Closed with Open selected.</title><rect width="640" height="210" fill="#f7f8fa"/><text x="20" y="24" fill="#b91c1c" font-weight="600">Misuse: tabs that filter</text><g fill="#1f2937"><text x="20" y="56">All</text><text x="64" y="56" font-weight="600">Open</text><text x="120" y="56">Closed</text></g><line x1="20" y1="66" x2="300" y2="66" stroke="#c4c8cf"/><line x1="60" y1="66" x2="100" y2="66" stroke="#1f2937" stroke-width="3"/><rect x="20" y="78" width="280" height="110" fill="#fff" stroke="#c4c8cf"/><g fill="#1f2937"><text x="32" y="102">Login fails on Safari</text><text x="32" y="130">Export drops the header row</text><text x="32" y="158">Date picker opens off screen</text></g><text x="340" y="24" fill="#047857" font-weight="600">Fix: a filter on the table</text><g stroke="#9aa1ab"><rect x="340" y="40" width="64" height="30" rx="6" fill="#fff"/><rect x="404" y="40" width="64" height="30" rx="6" fill="#1f2937"/><rect x="468" y="40" width="64" height="30" rx="6" fill="#fff"/></g><text x="372" y="60" text-anchor="middle" fill="#1f2937">All</text><text x="436" y="60" text-anchor="middle" fill="#fff">Open</text><text x="500" y="60" text-anchor="middle" fill="#1f2937">Closed</text><rect x="340" y="78" width="280" height="110" fill="#fff" stroke="#c4c8cf"/><g fill="#1f2937"><text x="352" y="102">Login fails on Safari</text><text x="352" y="130">Export drops the header row</text><text x="352" y="158">Date picker opens off screen</text></g></svg>

On the left, every tab shows the same columns of the same issues, so the tabs are filter values dressed as places. On the right the values sit with the table they narrow, where a second filter can join them.

Choose link tabs when each tab has an address worth sharing, and panel tabs when it does not; never mix the two in one row. **Use tabs only for different content, never for a filtered or reformatted view of the same content.** *Weight: strong* for the second part (Carbon, Atlassian and the rest of the tab guidance agree). *Weight: contested* for link tabs, where Primer on one side and Atlassian with GOV.UK on the other disagree, so a project records its choice.

---

## The segmented control

A segmented control is a short joined row that switches a view or a mode of the same content, applies at once, and keeps one segment selected.

A planning screen shows work as a List, a Board or a Calendar. Choosing Board redraws the same tasks as columns; nothing is saved, nothing is navigated to. That is the job [Apple's segmented control guidance](https://developer.apple.com/tutorials/data/design/human-interface-guidelines/segmented-controls.json) names: closely related choices that affect an object, a state or a view.

Four questions describe any segmented control: how many segments, how many may be on, how wide it is, and when it applies.

The count is small everywhere. Apple advises about five on iPhone and five to seven in a wide window. Primer allows two to five text segments, or six with icons only. Material's [segmented buttons](https://developer.android.com/develop/ui/compose/components/segmented-button) take two to five. Carbon's [content switcher](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/content-switcher/usage.mdx) sets no upper number. The toolkit's own design standard sets four and sends anything longer to a menu, a stricter line than the systems draw.

How many may be on is where systems split. Primer, Carbon and Spectrum's segmented control allow exactly one. Apple allows several on macOS, and Material's segmented buttons offered single and multi-select. The Material story is the instructive one: the [Material components for Android documentation](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/ToggleButtonGroup.md) now says segmented buttons are being deprecated in the Material 3 Expressive update, replaced by the connected button group. Whether the connected group keeps multi-select is not yet documented. Elsewhere the multi-select row lives under another name, the toggle-button group (see [Toggle-button groups](#toggle-button-groups)).

Width is a look, and here systems split too.

<svg role="img" viewBox="0 0 640 170" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>The same List, Board, Calendar control twice. Top: equal segments filling the full width of the panel, as Apple and Carbon draw it. Bottom: segments hugging their labels, as Primer, MUI and Spectrum draw it by default.</title><rect width="640" height="170" fill="#f7f8fa"/><text x="20" y="24" fill="#1f2937" font-weight="600">Equal, filling the width (Apple, Carbon)</text><g stroke="#9aa1ab"><rect x="20" y="36" width="200" height="34" rx="6" fill="#fff"/><rect x="220" y="36" width="200" height="34" rx="6" fill="#1f2937"/><rect x="420" y="36" width="200" height="34" rx="6" fill="#fff"/></g><text x="120" y="58" text-anchor="middle" fill="#1f2937">List</text><text x="320" y="58" text-anchor="middle" fill="#fff">Board</text><text x="520" y="58" text-anchor="middle" fill="#1f2937">Calendar</text><text x="20" y="104" fill="#1f2937" font-weight="600">Hugging the labels, fill on request (Primer, MUI, Spectrum)</text><g stroke="#9aa1ab"><rect x="20" y="116" width="60" height="34" rx="6" fill="#fff"/><rect x="80" y="116" width="70" height="34" rx="6" fill="#1f2937"/><rect x="150" y="116" width="90" height="34" rx="6" fill="#fff"/></g><text x="50" y="138" text-anchor="middle" fill="#1f2937">List</text><text x="115" y="138" text-anchor="middle" fill="#fff">Board</text><text x="195" y="138" text-anchor="middle" fill="#1f2937">Calendar</text></svg>

Apple says segments are usually equal in width, and UIKit sizes them equally unless told to [size by content](https://developer.apple.com/tutorials/data/documentation/uikit/uisegmentedcontrol/apportionssegmentwidthsbycontent.json). Carbon asks for equal widths too. Primer, MUI and Spectrum hug the labels and offer a property (`fullWidth`, `isJustified`) to stretch. Either holds up; equal widths read as one object, hugging wastes less space on a wide screen.

When it applies is not a matter of taste. Primer says the choice applies on the click, and [Primer's radio group guidance](https://raw.githubusercontent.com/primer/design/main/content/components/radio-group.mdx) adds the exception that matters for forms: a control that applies at once does not belong inside a bigger form whose other fields wait for Submit.

Use a segmented control for two to four short choices of one view or mode, one selected at a time, applying on the click. **Keep it out of any form that saves with a button.** *Weight: strong* for the job, *moderate* for keeping it out of forms (Primer says so directly; Carbon and Spectrum describe only view switching), *contested* for single or multi-select and for width, which a project records.

---

## Tabs, segments or radios

Three rows can look identical: panel tabs, a segmented control and a row of radios drawn as joined buttons. They differ in what changes, when, and what the browser sends.

Here is a Light, Dark, System choice in each of the three roles.

<svg role="img" viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Three Light, Dark, System rows side by side. Panel tabs over a different panel about the dark theme. A segmented control over a preview that has already turned dark. A joined row of radio buttons inside a form with a Save button below.</title><rect width="640" height="250" fill="#f7f8fa"/><text x="20" y="24" fill="#1f2937" font-weight="600">Panel tabs</text><g fill="#1f2937"><text x="20" y="56">Light</text><text x="70" y="56" font-weight="600">Dark</text><text x="118" y="56">System</text></g><line x1="20" y1="66" x2="190" y2="66" stroke="#c4c8cf"/><line x1="66" y1="66" x2="104" y2="66" stroke="#1f2937" stroke-width="3"/><rect x="20" y="78" width="170" height="90" fill="#fff" stroke="#c4c8cf"/><text x="30" y="102" fill="#1f2937">Dark theme tokens</text><text x="30" y="124" fill="#4b5563">A different panel</text><text x="30" y="142" fill="#4b5563">of the same page</text><text x="20" y="200" fill="#4b5563">Different content</text><text x="230" y="24" fill="#1f2937" font-weight="600">Segmented control</text><g stroke="#9aa1ab"><rect x="230" y="40" width="56" height="30" rx="6" fill="#fff"/><rect x="286" y="40" width="56" height="30" rx="6" fill="#1f2937"/><rect x="342" y="40" width="62" height="30" rx="6" fill="#fff"/></g><text x="258" y="60" text-anchor="middle" fill="#1f2937">Light</text><text x="314" y="60" text-anchor="middle" fill="#fff">Dark</text><text x="373" y="60" text-anchor="middle" fill="#1f2937">System</text><rect x="230" y="78" width="174" height="90" fill="#1f2937"/><text x="242" y="102" fill="#f9fafb">Button preview</text><rect x="242" y="116" width="80" height="30" rx="6" fill="#f9fafb"/><text x="282" y="136" text-anchor="middle" fill="#1f2937">Send</text><text x="230" y="200" fill="#4b5563">Same content, changes now</text><text x="440" y="24" fill="#1f2937" font-weight="600">Radios, joined</text><text x="440" y="50" fill="#1f2937">Theme</text><g stroke="#9aa1ab"><rect x="440" y="60" width="56" height="30" rx="6" fill="#fff"/><rect x="496" y="60" width="56" height="30" rx="6" fill="#1f2937"/><rect x="552" y="60" width="62" height="30" rx="6" fill="#fff"/></g><text x="468" y="80" text-anchor="middle" fill="#1f2937">Light</text><text x="524" y="80" text-anchor="middle" fill="#fff">Dark</text><text x="583" y="80" text-anchor="middle" fill="#1f2937">System</text><rect x="440" y="120" width="70" height="30" rx="6" fill="#1f2937"/><text x="475" y="140" text-anchor="middle" fill="#fff">Save</text><text x="440" y="200" fill="#4b5563">A value, kept on Save</text></svg>

Before reading on, consider which of the three still works if a script fails to load. Only the third: a joined row of real radios inside a form posts its value like any other radio. Panel tabs need a script, and so does a segmented control built as pressed buttons.

That is the mechanism behind the difference. Panel tabs are a `tablist` of `tab` elements; a segmented control is a group of buttons with `aria-pressed`, or a radio group that applies on change; the joined row in a form is native `input type="radio"` elements drawn as buttons.

Is the third row endorsed? Two shipping libraries build it. [Ant Design's radio](https://raw.githubusercontent.com/ant-design/ant-design/master/components/radio/index.en-US.md) offers `optionType="button"`, and its own [form demo](https://raw.githubusercontent.com/ant-design/ant-design/master/components/form/demo/validate-other.tsx) puts a row of button radios beside ordinary radios with a Submit button. [Mantine's segmented control](https://raw.githubusercontent.com/mantinedev/mantine/master/apps/mantine.dev/src/pages/core/segmented-control.mdx) is built on radio inputs and takes a `name` so its value joins the submitted form. Neither writes guidance on when to prefer it. On the other side, Primer's objection is to its segmented control component inside a form, not to radios that happen to look joined. No system has published a test of whether a joined row in a form misleads people into thinking it applied.

So the look is weakly supported and the build is not in doubt: if a joined row appears in a form, it must be radios. **Draw a single choice in a saving form as ordinary stacked radios by default, and if a joined row is wanted, build it from radios.** *Weight: strong* for the radios, *weak* for the joined look, which rests on two libraries' code with no guidance and no user research.

---

## Toggle-button groups

A toggle-button group is a joined row where each button turns an option on or off, and several may be on at once.

A text editor's toolbar has Bold, Italic and Underline. A sentence can be bold and italic together, so two buttons are pressed. That is the case [MUI's toggle button documentation](https://raw.githubusercontent.com/mui/material-ui/master/docs/data/material/components/toggle-button/toggle-button.md) uses for multiple selection, and its exclusive mode (one at a time) is the segmented control under another name.

<svg role="img" viewBox="0 0 640 140" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="14"><title>Left: a formatting toolbar with Bold and Italic pressed and Underline not pressed, above a sentence set in bold italic. Right: an alignment control Left, Center, Right with only Center selected.</title><rect width="640" height="140" fill="#f7f8fa"/><text x="20" y="24" fill="#1f2937" font-weight="600" font-size="13">Several on: a toggle-button group</text><g stroke="#9aa1ab"><rect x="20" y="36" width="44" height="34" rx="6" fill="#1f2937"/><rect x="64" y="36" width="44" height="34" rx="6" fill="#1f2937"/><rect x="108" y="36" width="44" height="34" rx="6" fill="#fff"/></g><text x="42" y="58" text-anchor="middle" fill="#fff" font-weight="700">B</text><text x="86" y="58" text-anchor="middle" fill="#fff" font-style="italic">I</text><text x="130" y="58" text-anchor="middle" fill="#1f2937" text-decoration="underline">U</text><text x="20" y="104" fill="#1f2937" font-weight="700" font-style="italic">Deadline moved to Friday</text><text x="340" y="24" fill="#1f2937" font-weight="600" font-size="13">One on: the exclusive mode</text><g stroke="#9aa1ab"><rect x="340" y="36" width="70" height="34" rx="6" fill="#fff"/><rect x="410" y="36" width="70" height="34" rx="6" fill="#1f2937"/><rect x="480" y="36" width="70" height="34" rx="6" fill="#fff"/></g><text x="375" y="58" text-anchor="middle" fill="#1f2937">Left</text><text x="445" y="58" text-anchor="middle" fill="#fff">Center</text><text x="515" y="58" text-anchor="middle" fill="#1f2937">Right</text></svg>

The left row shows its value in the text it changes, and it changes it the instant a button is pressed. The right row looks the same and allows only one.

Three systems have shipped this as one component with a switch for the mode. MUI has `exclusive`, [Spectrum's toggle button group](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/dev/s2-docs/pages/s2/ToggleButtonGroup.mdx) has `selectionMode` single or multiple, and Material's toggle button group has `singleSelection`, off by default, though Material is now deprecating it with its segmented buttons. Each draws the group as one joined container, and each applies on the press.

A toggle-button group belongs in toolbars and other places where options apply to something already on screen. **Use it for related options that may be on together and apply immediately; for several values saved with a form, use checkboxes.** *Weight: moderate* (MUI and Spectrum agree on the component, Material's version being deprecated; the form rule follows from the timing line in [Two questions decide](#two-questions-decide)).

---

## Button groups and split buttons

A button group runs actions and chooses nothing; a split button is one main action with its alternatives behind an arrow.

A pull request page offers Merge, with Squash and merge and Rebase and merge as alternatives. A dialog offers Cancel and Save. Neither row has a selected state, because pressing a button does not leave it on.

<svg role="img" viewBox="0 0 640 170" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Left: a split button reading Merge pull request with a separate arrow that has opened a menu of Squash and merge and Rebase and merge. Right, misuse: a group of three action buttons Low, Medium, High where Medium is drawn filled as if selected.</title><rect width="640" height="170" fill="#f7f8fa"/><text x="20" y="24" fill="#047857" font-weight="600">Split button: one main action</text><rect x="20" y="36" width="160" height="34" rx="6" fill="#1f2937"/><text x="100" y="58" text-anchor="middle" fill="#fff">Merge pull request</text><rect x="182" y="36" width="34" height="34" rx="6" fill="#1f2937"/><path d="M192 49 l7 7 l7 -7" stroke="#fff" fill="none" stroke-width="2"/><rect x="20" y="76" width="196" height="70" rx="6" fill="#fff" stroke="#c4c8cf"/><text x="32" y="102" fill="#1f2937">Squash and merge</text><text x="32" y="130" fill="#1f2937">Rebase and merge</text><text x="340" y="24" fill="#b91c1c" font-weight="600">Misuse: a button group that selects</text><text x="340" y="52" fill="#1f2937">Priority</text><g stroke="#9aa1ab"><rect x="340" y="62" width="80" height="34" rx="6" fill="#fff"/><rect x="424" y="62" width="80" height="34" rx="6" fill="#1f2937"/><rect x="508" y="62" width="80" height="34" rx="6" fill="#fff"/></g><text x="380" y="84" text-anchor="middle" fill="#1f2937">Low</text><text x="464" y="84" text-anchor="middle" fill="#fff">Medium</text><text x="548" y="84" text-anchor="middle" fill="#1f2937">High</text><text x="340" y="126" fill="#4b5563">A filled "selected" button announces</text><text x="340" y="144" fill="#4b5563">nothing: build it as radios.</text></svg>

The split button keeps the common action one click away and the rarer ones one click further. The priority row on the right borrows the button group's look for a choice, and a screen reader hears three buttons, none of them selected.

Systems agree a button group is a set of related actions. [Primer's button group](https://raw.githubusercontent.com/primer/design/main/content/components/button-group.mdx) asks for buttons grouped by similar function, not by being close together, and adds that a group is not a toolbar by default. [Polaris's button group](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/actions/button-group.mdx) groups calls to action that are related. On size, [Carbon's button guidance](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/button/usage.mdx) sends anything past three actions to a menu button.

Material shows how the shapes relate. Its [button groups](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/ButtonGroup.md) come as a standard group with gaps and a connected group with shared edges, and its [split button](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/SplitButton.md) is described as a special connected group. A connected group that selects is the toggle-button group again.

Group actions by what they do and keep the group to three, with the rest in a menu. **If a row keeps one button looking pressed, it is choosing, and it is a segmented control, a toggle group or radios.** *Weight: strong* for grouping by function, *weak* for the count of three, which rests on Carbon.

---

## Chips by kind

Chips are five different things under one rounded shape: two kinds choose, one holds entered values, and two act.

A filter bar over a list of designs shows Web, iOS and Android as chips with a check mark on the ones chosen. A recipient field holds the names already typed, each with a small cross. A message offers Add to calendar. A search box suggests Kitchen, Bathroom and Garden as you type.

<svg role="img" viewBox="0 0 640 230" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Four rows of chips. Filter chips Web, iOS, Android with checks on Web and iOS. Input chips Ana López and Sam Okafor, each with a remove cross, inside a To field. An assist chip with a calendar icon reading Add to calendar. Suggestion chips Kitchen, Bathroom, Garden beside a search field.</title><rect width="640" height="230" fill="#f7f8fa"/><text x="20" y="34" fill="#1f2937">Filter</text><g stroke="#9aa1ab"><rect x="130" y="16" width="76" height="28" rx="14" fill="#e5e7eb"/><rect x="212" y="16" width="70" height="28" rx="14" fill="#e5e7eb"/><rect x="288" y="16" width="78" height="28" rx="14" fill="#fff"/></g><text x="146" y="35" fill="#1f2937">✓ Web</text><text x="226" y="35" fill="#1f2937">✓ iOS</text><text x="304" y="35" fill="#1f2937">Android</text><text x="20" y="88" fill="#1f2937">Input</text><rect x="130" y="66" width="380" height="36" rx="4" fill="#fff" stroke="#9aa1ab"/><text x="140" y="89" fill="#4b5563">To</text><g stroke="#9aa1ab" fill="#e5e7eb"><rect x="166" y="72" width="100" height="24" rx="12"/><rect x="272" y="72" width="110" height="24" rx="12"/></g><text x="176" y="89" fill="#1f2937">Ana López  ×</text><text x="282" y="89" fill="#1f2937">Sam Okafor  ×</text><text x="20" y="144" fill="#1f2937">Assist</text><rect x="130" y="126" width="140" height="28" rx="8" fill="#fff" stroke="#9aa1ab"/><rect x="142" y="134" width="12" height="12" rx="2" fill="none" stroke="#1f2937"/><text x="162" y="145" fill="#1f2937">Add to calendar</text><text x="20" y="190" fill="#1f2937">Suggestion</text><rect x="130" y="172" width="240" height="26" rx="4" fill="#fff" stroke="#9aa1ab"/><text x="140" y="190" fill="#4b5563">ideas for a small</text><g stroke="#9aa1ab" fill="#fff"><rect x="380" y="172" width="72" height="26" rx="8"/><rect x="458" y="172" width="84" height="26" rx="8"/><rect x="548" y="172" width="70" height="26" rx="8"/></g><text x="390" y="190" fill="#1f2937">Kitchen</text><text x="468" y="190" fill="#1f2937">Bathroom</text><text x="558" y="190" fill="#1f2937">Garden</text></svg>

Only the first row chooses. The second shows values someone entered; the third and fourth run something when tapped.

Material names four kinds. Its [chip documentation](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/Chip.md) sorts them by two questions: does the chip act or filter, and did the product generate it or did the person. Assist chips act; suggestion chips offer generated next steps; filter chips narrow content; input chips hold what the person entered. Single selection is a setting on the chip group, which turns a row of filter chips into choice chips, the fifth kind.

Other systems have fewer kinds. [Carbon's tags](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/tag/usage.mdx) label, filter, remove or select. It has no chip that runs an action, so assist and suggestion chips are a Material idea, and outside it the same job is a small button. The cut between a chip that toggles and a chip that holds a value with a remove button is a cut between two components, as [Component or value](when-to-split-or-merge-a-component.md#component-or-value) argues for the button family.

Name the chip by its job before drawing it. **Filter and choice chips choose, input chips hold values, assist and suggestion chips act, and each is built as the control it behaves like.** *Weight: moderate* for filter chips (Material and Carbon), *weak* for assist and suggestion chips, which only Material has.

---

## Filter, choice or checkbox chips

Three rows of rounded labels can look the same: filter chips that narrow a list now, choice chips that pick one value, and checkboxes drawn as chips in a form.

Here is one row of weekday chips in all three roles.

<svg role="img" viewBox="0 0 640 240" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Three rows of chips Mon, Tue, Wed, Thu, Fri. Top: filter chips Tue and Thu checked, beside a count of 12 bookings already updated. Middle: choice chips for a weekly meeting day, only Wed selected, beside Save. Bottom: checkbox chips for working days, Mon to Thu checked, beside Save.</title><rect width="640" height="240" fill="#f7f8fa"/><g fill="#1f2937"><text x="20" y="38">Filter chips</text><text x="20" y="118">Choice chips</text><text x="20" y="198">Checkbox chips</text></g><g fill="#4b5563"><text x="20" y="54">narrow now, several</text><text x="20" y="134">one value, on Save</text><text x="20" y="214">several values, on Save</text></g><g stroke="#9aa1ab"><rect x="170" y="22" width="56" height="28" rx="14" fill="#fff"/><rect x="232" y="22" width="56" height="28" rx="14" fill="#e5e7eb"/><rect x="294" y="22" width="56" height="28" rx="14" fill="#fff"/><rect x="356" y="22" width="56" height="28" rx="14" fill="#e5e7eb"/><rect x="418" y="22" width="56" height="28" rx="14" fill="#fff"/></g><g fill="#1f2937" text-anchor="middle"><text x="198" y="41">Mon</text><text x="260" y="41">✓ Tue</text><text x="322" y="41">Wed</text><text x="384" y="41">✓ Thu</text><text x="446" y="41">Fri</text></g><text x="490" y="41" fill="#4b5563">12 bookings</text><g stroke="#9aa1ab"><rect x="170" y="102" width="56" height="28" rx="14" fill="#fff"/><rect x="232" y="102" width="56" height="28" rx="14" fill="#fff"/><rect x="294" y="102" width="56" height="28" rx="14" fill="#1f2937"/><rect x="356" y="102" width="56" height="28" rx="14" fill="#fff"/><rect x="418" y="102" width="56" height="28" rx="14" fill="#fff"/></g><g fill="#1f2937" text-anchor="middle"><text x="198" y="121">Mon</text><text x="260" y="121">Tue</text><text x="322" y="121" fill="#fff">Wed</text><text x="384" y="121">Thu</text><text x="446" y="121">Fri</text></g><rect x="500" y="102" width="60" height="28" rx="6" fill="#1f2937"/><text x="530" y="121" text-anchor="middle" fill="#fff">Save</text><g stroke="#9aa1ab"><rect x="170" y="182" width="56" height="28" rx="14" fill="#e5e7eb"/><rect x="232" y="182" width="56" height="28" rx="14" fill="#e5e7eb"/><rect x="294" y="182" width="56" height="28" rx="14" fill="#e5e7eb"/><rect x="356" y="182" width="56" height="28" rx="14" fill="#e5e7eb"/><rect x="418" y="182" width="56" height="28" rx="14" fill="#fff"/></g><g fill="#1f2937" text-anchor="middle"><text x="198" y="201">✓ Mon</text><text x="260" y="201">✓ Tue</text><text x="322" y="201">✓ Wed</text><text x="384" y="201">✓ Thu</text><text x="446" y="201">Fri</text></g><rect x="500" y="182" width="60" height="28" rx="6" fill="#1f2937"/><text x="530" y="201" text-anchor="middle" fill="#fff">Save</text></svg>

The top row has already changed the count beside it. The middle row allows one and waits for Save. The bottom row allows several and waits for Save. Only the count and the Save button tell them apart.

The build follows the role. Filter chips that apply at once may be checkboxes in a filter form or buttons with `aria-pressed`. A single choice saved with the form is radios drawn as chips. Several values saved with the form are checkboxes drawn as chips. Where a chip shows a short label such as Mon, its accessible name is still the full day, so a screen reader says Monday.

Carbon adds a condition on the look: its selectable tags may stand in for form controls when the whole form uses tags as its selection style. That is the only source found that asks one form to keep one look for its choices.

Give every chip row a visible label and, if it waits for Save, a Save button in sight. **A chip that waits for Save is a radio or a checkbox, and should be built as one.** *Weight: strong* for the build (it follows from the HTML form data rule and Primer's timing line), *weak* for Carbon's one-look condition.

---

## Radios and checkboxes, drawn differently

In a form, radios and checkboxes may be stacked, set in a row, drawn as tiles or drawn as chips, and stacked is the default every system names first.

A billing choice, by the day or by the hour, can take any of four looks.

<svg role="img" viewBox="0 0 640 280" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Four ways to draw a Billed by choice in a form: stacked radios Day and Hour; inline radios Day and Hour on one line; two bordered tiles, By the day with a line about a fixed day rate, and By the hour with a line about logged hours; a joined row of radio buttons Day and Hour.</title><rect width="640" height="280" fill="#f7f8fa"/><text x="20" y="24" fill="#1f2937" font-weight="600">Stacked (default)</text><g fill="#fff" stroke="#4b5563"><circle cx="30" cy="50" r="8"/><circle cx="30" cy="80" r="8"/></g><circle cx="30" cy="50" r="4" fill="#1f2937"/><text x="46" y="55" fill="#1f2937">Day</text><text x="46" y="85" fill="#1f2937">Hour</text><text x="340" y="24" fill="#1f2937" font-weight="600">Inline (two short options)</text><g fill="#fff" stroke="#4b5563"><circle cx="350" cy="50" r="8"/><circle cx="420" cy="50" r="8"/></g><circle cx="350" cy="50" r="4" fill="#1f2937"/><text x="366" y="55" fill="#1f2937">Day</text><text x="436" y="55" fill="#1f2937">Hour</text><text x="20" y="134" fill="#1f2937" font-weight="600">Tiles (each needs a line)</text><rect x="20" y="146" width="280" height="56" rx="8" fill="#fff" stroke="#1f2937" stroke-width="2"/><circle cx="40" cy="166" r="7" fill="#fff" stroke="#4b5563"/><circle cx="40" cy="166" r="3.5" fill="#1f2937"/><text x="56" y="171" fill="#1f2937" font-weight="600">By the day</text><text x="56" y="190" fill="#4b5563">A fixed rate for each day booked</text><rect x="20" y="210" width="280" height="56" rx="8" fill="#fff" stroke="#9aa1ab"/><circle cx="40" cy="230" r="7" fill="#fff" stroke="#4b5563"/><text x="56" y="235" fill="#1f2937" font-weight="600">By the hour</text><text x="56" y="254" fill="#4b5563">Invoiced from the hours logged</text><text x="340" y="134" fill="#1f2937" font-weight="600">Joined row (radios underneath)</text><g stroke="#9aa1ab"><rect x="340" y="146" width="80" height="34" rx="6" fill="#1f2937"/><rect x="420" y="146" width="80" height="34" rx="6" fill="#fff"/></g><text x="380" y="168" text-anchor="middle" fill="#fff">Day</text><text x="460" y="168" text-anchor="middle" fill="#1f2937">Hour</text></svg>

Every one of these posts `billing=day` when the form is saved, because every one is a radio underneath. They differ in how much each option can say and how fast the eye finds them.

Stacked is the default across the board. [GOV.UK](https://raw.githubusercontent.com/alphagov/govuk-design-system/main/src/components/radios/index.md), Carbon, [Fluent](https://fluent2.microsoft.design/components/web/react/core/radiogroup/usage) and [Spectrum](https://spectrum.adobe.com/web/rsp/components/radio-group) all lay radios out vertically first, Carbon citing easier reading. Inline is allowed on conditions that vary: GOV.UK allows it only for two short options and stacks them again on a small screen, while Fluent and Spectrum allow it to save space.

Tiles earn their place when an option needs more than its label. [Carbon's radio guidance](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/radio-button/usage.mdx) points to selectable tiles when a choice needs pricing or a link to decide. Carbon's [tiles](https://carbondesignsystem.com/components/tile/usage/) tell the story of what they are underneath: its single-select tiles swapped their check mark icon for a radio icon, because the behaviour was always a radio's.

The joined row is the look with the least support, covered in [Tabs, segments or radios](#tabs-segments-or-radios): built by Ant Design and Mantine, written up by nobody.

Take a two-option choice in a form with Save and draw it stacked, or inline if both labels are short. Use tiles only when each option needs a line of its own. **Whatever the look, build it from radios or checkboxes, and keep the Save button in sight.** *Weight: strong* for stacked as the default, *contested* for inline, *moderate* for tiles, *weak* for the joined row.

---

## Five real cases

The same two questions settle five common screens.

**A weekday picker in a form.** A recurring booking repeats on some days of the week, saved with the form. Several days may hold, and nothing applies until Save, so these are checkboxes. The weak version is seven checkboxes stacked down a bordered box with no summary; the stronger one lays the same checkboxes out in one row of short day labels after the interval, with a line saying the rule back in words.

<svg role="img" viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Left: seven weekday checkboxes stacked in a tall bordered box, Monday to Sunday, three checked. Right: Repeat every 1 week on, then one row of short day chips M T W T F S S with Monday, Wednesday and Friday checked, an Ends field, and a summary line reading Weekly on Mon, Wed, Fri until 31 Dec.</title><rect width="640" height="250" fill="#f7f8fa"/><text x="20" y="24" fill="#b91c1c" font-weight="600">Before</text><rect x="20" y="34" width="200" height="200" rx="6" fill="#fff" stroke="#9aa1ab"/><g fill="#fff" stroke="#4b5563"><rect x="32" y="46" width="14" height="14" rx="2"/><rect x="32" y="72" width="14" height="14" rx="2"/><rect x="32" y="98" width="14" height="14" rx="2"/><rect x="32" y="124" width="14" height="14" rx="2"/><rect x="32" y="150" width="14" height="14" rx="2"/><rect x="32" y="176" width="14" height="14" rx="2"/><rect x="32" y="202" width="14" height="14" rx="2"/></g><g fill="#1f2937"><rect x="35" y="49" width="8" height="8"/><rect x="35" y="101" width="8" height="8"/><rect x="35" y="153" width="8" height="8"/><text x="56" y="58">Monday</text><text x="56" y="84">Tuesday</text><text x="56" y="110">Wednesday</text><text x="56" y="136">Thursday</text><text x="56" y="162">Friday</text><text x="56" y="188">Saturday</text><text x="56" y="214">Sunday</text></g><text x="260" y="24" fill="#047857" font-weight="600">After</text><text x="260" y="56" fill="#1f2937">Repeat every</text><rect x="352" y="40" width="40" height="26" rx="4" fill="#fff" stroke="#9aa1ab"/><text x="372" y="58" text-anchor="middle" fill="#1f2937">1</text><text x="400" y="58" fill="#1f2937">week on</text><g stroke="#9aa1ab"><rect x="260" y="78" width="40" height="32" rx="16" fill="#1f2937"/><rect x="306" y="78" width="40" height="32" rx="16" fill="#fff"/><rect x="352" y="78" width="40" height="32" rx="16" fill="#1f2937"/><rect x="398" y="78" width="40" height="32" rx="16" fill="#fff"/><rect x="444" y="78" width="40" height="32" rx="16" fill="#1f2937"/><rect x="490" y="78" width="40" height="32" rx="16" fill="#fff"/><rect x="536" y="78" width="40" height="32" rx="16" fill="#fff"/></g><g text-anchor="middle"><text x="280" y="99" fill="#fff">M</text><text x="326" y="99" fill="#1f2937">T</text><text x="372" y="99" fill="#fff">W</text><text x="418" y="99" fill="#1f2937">T</text><text x="464" y="99" fill="#fff">F</text><text x="510" y="99" fill="#1f2937">S</text><text x="556" y="99" fill="#1f2937">S</text></g><text x="260" y="140" fill="#1f2937">Ends</text><rect x="300" y="124" width="140" height="26" rx="4" fill="#fff" stroke="#9aa1ab"/><text x="310" y="142" fill="#1f2937">31 Dec 2026</text><text x="260" y="180" fill="#1f2937">Weekly on Mon, Wed, Fri until 31 Dec</text><rect x="260" y="200" width="60" height="28" rx="6" fill="#1f2937"/><text x="290" y="219" text-anchor="middle" fill="#fff">Save</text></svg>

The "after" row is still seven checkboxes, each named with its full day so a screen reader says Monday rather than M. Two commercial recurrence editors, Kendo's and [Syncfusion's](https://raw.githubusercontent.com/syncfusion/ej2-javascript-ui-controls/master/controls/schedule/src/recurrence-editor/recurrence-editor.ts), draw a similar row; Kendo [replaced its checkboxes with a joined button row](https://docs.telerik.com/kendo-ui/knowledge-base/scheduler-dropdown-and-checkbboxes-recurrnceeditor) in a 2020 release, a script-driven widget that sends the value itself. Without that script, a form needs the checkboxes.

**A theme switch.** If the page applies Light, Dark or System the moment it is touched, it is a segmented control. If the same choice sits among other settings that wait for Save, it is three radios. One screen should not do both.

**A view switch.** List, Board and Calendar over the same tasks are a segmented control: same content, another way, applied at once. If Board had a different address and other content, they would be tabs.

**A list filter.** Three statuses that may combine, applied at once, are filter chips with their counts. Past four values, a menu with checkboxes holds them without wrapping to a second row.

<svg role="img" viewBox="0 0 640 160" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;margin:2em 0" font-family="system-ui, sans-serif" font-size="13"><title>Left: three filter chips Open 12, Draft 3, Closed 40 with Open checked. Right: a Status menu button reading Status: 2 of 7, opened to a list of checkboxes showing the first three of seven statuses.</title><rect width="640" height="160" fill="#f7f8fa"/><text x="20" y="24" fill="#1f2937" font-weight="600">Three values: chips</text><g stroke="#9aa1ab"><rect x="20" y="36" width="88" height="28" rx="14" fill="#e5e7eb"/><rect x="114" y="36" width="76" height="28" rx="14" fill="#fff"/><rect x="196" y="36" width="88" height="28" rx="14" fill="#fff"/></g><g fill="#1f2937"><text x="34" y="55">✓ Open 12</text><text x="130" y="55">Draft 3</text><text x="210" y="55">Closed 40</text></g><text x="340" y="24" fill="#1f2937" font-weight="600">Seven values: a menu</text><rect x="340" y="36" width="160" height="28" rx="6" fill="#fff" stroke="#9aa1ab"/><text x="352" y="55" fill="#1f2937">Status: 2 of 7</text><path d="M484 46 l5 5 l5 -5" stroke="#1f2937" fill="none"/><rect x="340" y="68" width="200" height="80" rx="6" fill="#fff" stroke="#c4c8cf"/><g fill="#fff" stroke="#4b5563"><rect x="352" y="80" width="12" height="12" rx="2"/><rect x="352" y="104" width="12" height="12" rx="2"/><rect x="352" y="128" width="12" height="12" rx="2"/></g><rect x="355" y="83" width="6" height="6" fill="#1f2937"/><rect x="355" y="131" width="6" height="6" fill="#1f2937"/><g fill="#1f2937"><text x="372" y="91">Open (12)</text><text x="372" y="115">In review (5)</text><text x="372" y="139">Blocked (2)</text></g></svg>

The chips keep every value in sight; the menu says how many are chosen and keeps the bar to one line.

**A billing choice in a form.** Day or Hour, saved with the project, is two radios: stacked by default, inline because both labels are short, never a segmented control.

Run each new row through the two questions before picking its component. **If it waits for Save, it is radios or checkboxes, whatever it looks like.** *Weight: strong.*

---

## Cheat sheet

| What the choice does | When it applies | Component | Not this |
|---|---|---|---|
| Goes to another page | on click, the address changes | link tabs (links, `aria-current`) | panel tabs |
| Shows another panel of one page | at once | panel tabs (`tablist`) | a segmented control |
| Shows the same content another way, one at a time | at once | segmented control | tabs |
| Turns related options on, several at once | at once | toggle-button group | checkboxes |
| Narrows a list by several values | at once | filter chips, a menu past four | tabs |
| Narrows a list to one value | at once | segmented control | tabs |
| Runs an action | on click | button, button group, split button | a button left looking pressed |
| Sets one value | on Save | radios: stacked, inline, tiles or chips | a segmented control |
| Sets several values (weekdays) | on Save | checkboxes: stacked, a row or chips | pressed buttons |
| Holds values someone entered | with the field | input chips with a remove button | filter chips |
| Offers a next step | on click | assist or suggestion chip, or a small button | a filter chip |

---

## The short version

Many controls can be drawn as one row of labels, and the drawing does not say what the row does. Two questions do: what the choice does, and whether it applies at once or waits for the form to be saved.

Tabs show different content: link tabs change the address, panel tabs swap a panel, and whether tabs may navigate at all is contested between Primer and Atlassian with GOV.UK. A segmented control shows the same content another way, applies at once, holds two to four choices, and keeps one selected; whether it may hold several, and whether it fills the width, are contested, and Material is replacing its segmented buttons with the connected button group. A toggle-button group turns several related options on at once, as a formatting toolbar does. Button groups and split buttons act and never stay pressed.

Chips come in five kinds. Filter and choice chips choose, input chips hold entered values, and assist and suggestion chips act, the last two being Material's alone.

Anything that waits for Save is radios or checkboxes, because a form sends checked inputs and never a pressed button. That is strong. Their look is a smaller decision: stacked first (strong), inline for two short options (contested), tiles when each option needs a line (moderate), chips where the whole form uses them (weak), a joined row (weak, built by two libraries with no guidance and no user research).

For the people downstream, write the job and the timing beside each row in the design: "filters now", "saved with the form". A developer who reads that builds the right element whatever the drawing looks like.

---

## What to re-check later

- Researched on 2026-11-30 against the docs and source of Primer, Carbon, Polaris, Atlassian, GOV.UK, Fluent, Spectrum, MUI, Material (Android components and Compose), Apple's guidelines, Ant Design and Mantine, plus NN/g.
- Material's segmented buttons are being deprecated in Material 3 Expressive in favour of the connected button group. Check whether the connected group keeps multi-select and what guidance m3.material.io gives, which could not be read as text.
- The joined row of radios in a form rests on Ant Design's and Mantine's code and demos, which give no usage guidance. A usability study of that look would move its weight.
- Kendo's switch from checkboxes to a button group is from a knowledge-base note on a 2020 release; current versions were not checked.
- Fluent 2's guidance pages and Spectrum's design site were partly unreachable as text; their component docs and source were used instead.

---

## Sources

**Primary**

- [Apple HIG, segmented controls](https://developer.apple.com/tutorials/data/design/human-interface-guidelines/segmented-controls.json)
- [UIKit, apportionsSegmentWidthsByContent](https://developer.apple.com/tutorials/data/documentation/uikit/uisegmentedcontrol/apportionssegmentwidthsbycontent.json)
- [Primer, segmented control](https://raw.githubusercontent.com/primer/design/main/content/components/segmented-control.mdx)
- [Primer, radio group](https://raw.githubusercontent.com/primer/design/main/content/components/radio-group.mdx)
- [Primer, underline nav](https://raw.githubusercontent.com/primer/design/main/content/components/underline-nav.mdx)
- [Primer, button group](https://raw.githubusercontent.com/primer/design/main/content/components/button-group.mdx)
- [Carbon, tabs](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/tabs/usage.mdx)
- [Carbon, content switcher](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/content-switcher/usage.mdx)
- [Carbon, radio button](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/radio-button/usage.mdx)
- [Carbon, tile](https://carbondesignsystem.com/components/tile/usage/)
- [Carbon, tag](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/tag/usage.mdx)
- [Carbon, button](https://raw.githubusercontent.com/carbon-design-system/carbon-website/main/src/pages/components/button/usage.mdx)
- [Polaris, button group](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/actions/button-group.mdx)
- [Atlassian, tabs](https://atlassian.design/components/tabs/usage)
- [GOV.UK, tabs](https://raw.githubusercontent.com/alphagov/govuk-design-system/main/src/components/tabs/index.md)
- [GOV.UK, radios](https://raw.githubusercontent.com/alphagov/govuk-design-system/main/src/components/radios/index.md)
- [Fluent 2, radio group](https://fluent2.microsoft.design/components/web/react/core/radiogroup/usage)
- [Spectrum, radio group](https://spectrum.adobe.com/web/rsp/components/radio-group)
- [React Spectrum S2, toggle button group](https://raw.githubusercontent.com/adobe/react-spectrum/main/packages/dev/s2-docs/pages/s2/ToggleButtonGroup.mdx)
- [MUI, toggle button](https://raw.githubusercontent.com/mui/material-ui/master/docs/data/material/components/toggle-button/toggle-button.md)
- [Material components for Android, toggle button group](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/ToggleButtonGroup.md)
- [Material components for Android, button groups](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/ButtonGroup.md)
- [Material components for Android, split button](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/SplitButton.md)
- [Material components for Android, chips](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/Chip.md)
- [Android developers, segmented button](https://developer.android.com/develop/ui/compose/components/segmented-button)
- [Ant Design, radio](https://raw.githubusercontent.com/ant-design/ant-design/master/components/radio/index.en-US.md)
- [Ant Design, form demo with button radios](https://raw.githubusercontent.com/ant-design/ant-design/master/components/form/demo/validate-other.tsx)
- [Mantine, segmented control](https://raw.githubusercontent.com/mantinedev/mantine/master/apps/mantine.dev/src/pages/core/segmented-control.mdx)
- [Kendo UI, recurrence editor days as a button group](https://docs.telerik.com/kendo-ui/knowledge-base/scheduler-dropdown-and-checkbboxes-recurrnceeditor)
- [Syncfusion, recurrence editor source](https://raw.githubusercontent.com/syncfusion/ej2-javascript-ui-controls/master/controls/schedule/src/recurrence-editor/recurrence-editor.ts)
- [HTML, constructing the form data set](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#constructing-the-form-data-set)

**Commentary and research**

- [Nielsen Norman Group, checkboxes vs radio buttons](https://www.nngroup.com/articles/checkboxes-vs-radio-buttons/)

**Related articles**

- [When to split or merge a component](when-to-split-or-merge-a-component.md)
- [What the State axis models](what-the-state-axis-models.md), on where a segment's selected state lives in Figma
