# UX fundamentals: what a screen is for, across screens

This file holds the UX area's fundamentals for building and auditing a design or a built page: what a screen is for, what it asks, what it shows first, what it remembers, what it admits it does not know, and when it may interrupt. Each section gives what good looks like, how to do it, the cases an agent meets, the accessibility criteria involved, what a script can check and what a reviewer judges, and its sources. It serves design-standard rule 1 (a page says where its figures come from and how fresh they are) and the principles *serve a real need*, *as little as possible*, *consistent, not uniform*, *discoverable*, *people in control*, *honest* and *clear words, clear hierarchy*. The moment-to-moment behaviour of a control (response, feedback, dialogs, validation) is the interaction file's; what a screen says is the content file's.

---

## User needs and tasks first

**What good looks like**
- [moderate] Every screen type has one need written in the user's words: `I need to… so that…`.
- [moderate] Every card, tab, column and action can point at that need; what cannot is removed.
- [moderate] The screen's title names its subject, and the first thing on it answers the need.
- [weak] Different audiences with different needs get different first screens.

**How.** Before drawing or building, write the need line for the screen in the format the [GOV.UK Service Manual](https://www.gov.uk/service-manual/user-research/start-by-learning-user-needs) gives ("I need/want/expect to…", then "So that…"), in words users would use themselves. Keep it in the template's spec or source comment where the next reviewer finds it. Order the screen by it: the answer to the need first, the supporting detail after, everything else one step away (see *Progressive disclosure*). When a stakeholder asks for an element, ask which need it serves; GOV.UK's [first design principle](https://www.gov.uk/guidance/government-design-principles) warns that "what they ask for isn't always what they need". Where research time is short, watching two or three real users do the task once beats an imagined user (commentary).

**Cases**
- An overview page tries to serve a designer (what to fix next), an engineer (does the code match) and a lead (is it improving) equally → pick the need the page exists for, lead with it, and link out to the others; a page that answers three needs equally answers none well.
- A dashboard card shows a figure nobody acts on → ask what decision it informs; if none, remove it (*serve a real need*).
- A request arrives for `a settings page` → first list what people would change and why; most view options belong on the view they affect (*Defaults*), and the page may not be needed.
- An audit that builds a page from a design with no stated purpose → report it as a finding: the page's purpose cannot be checked, so nothing on it can be judged.

**Accessibility.** WCAG 2.2 [2.4.2 Page Titled](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html) (A): the need line supplies the title. [2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html) (AA) applies to every heading. One `h1` and an ordered outline are code-standard rule 1.

**Build.**
- [required] The need line lives in the template's spec or a source comment beside it; the page carries it as a `title` that names the subject and as the `h1` code-standard rule 1 places.
- [weak] Markup: [HTML semantics: document metadata](../../code/html-semantics.md#document-metadata) and [headings and the outline](../../code/html-semantics.md#headings-and-the-outline).

**Check.** *Script:* could check that every template declares a purpose in its spec, and that each page's `title` and `h1` are present and differ from the site name alone. *Judgement:* is the need real, and does the first screen answer it before anything else?

**Sources.** GOV.UK design principles and Service Manual above; [Polaris experience values](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/foundations/experience-values.mdx), "Considerate": "don't assume the perfect situation, preparation, or usage". For the whole journey, GOV.UK [Service Standard point 2](https://www.gov.uk/service-manual/service-standard/point-2-solve-a-whole-problem) ("solve a whole problem for users") and Carbon's [Universal Experiences](https://carbondesignsystem.com/building-experiences/overview/) nine stages. Carbon's stages are written for a commercial product; the toolkit uses them as a checklist of moments (first contact, onboarding, routine use, getting help, expansion), not a template.

---

## Information architecture: grouping, labelling, depth

**What good looks like**
- [weak] Navigation shows where the reader is first, then what is nearby; local navigation is quieter than global.
- [weak] Grouping follows the reader's model of the subject, not the tools or teams that produce it.
- [weak] An object that appears in two places links between them.
- [weak] Tabs choose which independent thing one screen is about; links move between screens.

**How.** Label groups with the reader's nouns; a label must let the reader predict what is inside. Keep depth shallow: if a reader must know which tool produced a fact to find it, the structure follows the toolkit's seams and not the reader's. The parts are patterns: global and local navigation ([menus: top menu bar](../patterns/menus.md#top-menu-bar), [sidebars: navigation sidebar](../patterns/sidebars.md#navigation-sidebar)), breadcrumbs ([breadcrumbs](../components/breadcrumbs.md#breadcrumbs)), tabs, which choose what one screen is about ([tabs](../components/tabs.md#tabs); design-standard rule 3 for the bar under them), and mega menus ([menus: mega menus](../patterns/menus.md#mega-menus)).

**Cases**
- An audit finding names a component, and the component's page does not link back to its findings → add both links; an object in two tools without a link between them is a bug: the journey has been cut along the tools' seams.
- Tabs used to filter one table, or tabs that change the address built as panel tabs → [tabs](../components/tabs.md#tabs).

**Accessibility.** [1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) (A): groups and hierarchy in the markup are code-standard rules 1 and 3. [2.4.5 Multiple Ways](https://www.w3.org/WAI/WCAG22/Understanding/multiple-ways.html) (AA): navigation and search, or navigation and an index. [2.4.8 Location](https://www.w3.org/WAI/WCAG22/Understanding/location.html) (AAA) is met by breadcrumbs and the marked current page (code-standard rule 64). [3.2.3 Consistent Navigation](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html) (AA) applies to repeated navigation.

**Build.**
- [required] Global and local navigation are landmarks per code-standard rule 1, in bands per code-standard rule 3.
- [required] The current page and its section are marked per code-standard rule 64, and the selected look is styled off the attribute.
- [weak] Markup: [HTML semantics: landmarks](../../code/html-semantics.md#landmarks) and [navigation markup](../../code/html-semantics.md#navigation-markup).

**Check.** *Script:* could check that every page is reachable from navigation; the navigation patterns carry their own checks. *Judgement:* does the grouping match how readers think about the subject?

**Sources.** As linked; where sources disagree on tabs, [tabs](../components/tabs.md#tabs).

---

## Journeys and multi-step flows

**What good looks like**
- [moderate] One question or decision per page, in a flow that reads in order.
- [moderate] A Back link on every step, and the browser's Back reaches the previous step with its answers kept.
- [moderate] A check-answers page before anything is written, and a Change from it returns there.
- [weak] Changing one answer never means walking the flow again.

**How.** Start with one thing per page ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)); group questions only where they are always answered together. Every step has a Back link and the browser Back must not break or clear the step's answers. Close small and medium flows with one [check answers page](https://design-system.service.gov.uk/patterns/check-answers/) immediately before the final write; for a long transaction, one per section. After a Change, Continue returns to the summary, not to the next question. Save answers per step so a reload or a failed submit loses nothing ([Primer saving](https://primer.style/product/ui-patterns/saving/): "the user's data should be preserved in the form"). Use a flow only when steps barely depend on each other; a wizard fails when users must move between interdependent steps ([NN/g progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)). On a small screen the same flow works unchanged, which is one of its strengths.

**Cases**
- Setting up a project (name, library files, code target, first audit) → one step each, then a summary listing what will be written, each line with Change, then one Create.
- Accepting a batch of parity waivers → list every waiver to be written with a way to edit or drop each, then commit once; the summary is the review step 3.3.4 asks for.
- A reader presses the browser Back on step three and lands on an empty step two → a bug: each step's answers live in the address or in saved state, and Back restores them (*State persistence*).
- A flow with interdependent settings (a choice on step four changes what step two means) → not a wizard; put those settings on one page.
- The final submit fails on the server → keep every answer, say what failed, and offer retry from the summary.

**Accessibility.** [3.3.4 Error Prevention (Legal, Financial, Data)](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html) (AA): the check-answers page is the check. [3.3.7 Redundant Entry](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html) (A): nothing asked twice (*Recognition over recall*). [2.2.1 Timing Adjustable](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html) (A) applies to any session time limit. 2.4.3 Focus Order (A): code-standard rule 2. Each step working as a real form with no script is code-standard rule 20.

**Build.**
- [required] Each step is a `form` held to code-standard rule 20; the Back link is an `a href` to the previous step.
- [moderate] Answers are kept per step on the server or in the address, so Back and reload restore them ([JavaScript: state in the address and history](../../code/javascript.md#state-in-the-address-and-history)).
- [weak] Markup and error handling: [HTML semantics: forms markup](../../code/html-semantics.md#forms-markup) and [form errors and validation](../../code/html-semantics.md#form-errors-and-validation).

**Check.** *Script:* could drive a flow and assert each step has a Back link, browser Back returns the previous step with its values, a summary precedes the final write, and Change returns to the summary. *Judgement:* should this be a flow at all, and how are the questions split?

**Sources.** GOV.UK patterns linked above. GOV.UK advises a check page per section for very large transactions and testing that with users; the toolkit follows it.

---

## Consistency and standards

**What good looks like**
- [strong] The same problem gets the same solution on every screen: one filter bar, one dialog shape, one name per thing.
- [required] Landmarks that sibling screens share keep the same relative order on each ([WCAG 3.2.3](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html)).
- [weak] They also keep the same place and size, measured as *How* says (beyond 3.2.3).
- [moderate] Conventions people know from elsewhere are followed unless there is a stated reason.
- [weak] A departure is documented with its reason.

**How.** Apply the test from [Salesforce Lightning](https://winter-20.lightningdesignsystem.com/guidelines/overview/): "applying the same solution to the same problem". Two screens that look different are fine if their problems differ; two that solve one problem differently are the defect. GOV.UK's [Be consistent, not uniform](https://www.gov.uk/guidance/government-design-principles) is the guard against forcing a pattern onto a problem it does not fit. Use the system component where one exists. Keep internal consistency (one product) and external consistency (web conventions: a logo links home, search is a box) per [NN/g heuristic 4](https://www.nngroup.com/articles/consistency-and-standards/). Measure what must not move between sibling templates and between states of one screen: header height, toolbar position, the first row of a table. Design-standard rule 2 holds the layout still when the reader switches tab, file or filter.

**Cases**
- Switching file tabs moves the page because one file type shows an action column → neither screen was wrong alone, the inconsistency lived in the journey ([interaction: layout stability](interaction.md#layout-stability)).
- Two pages each build their own filter row for the same kind of list → one filter bar, laid out the same everywhere (design-standard rule 3).
- The same action is `Run audit` on one page and `Check` on another → one label from the kept list of terms (the content file).
- A screen genuinely needs a different layout (a canvas, not a list) → allowed; write the reason beside it so the next review does not "fix" it.

**Accessibility.** [3.2.3 Consistent Navigation](https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html) (AA) applies to repeated navigation. [3.2.4 Consistent Identification](https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html) (AA) applies to components. [3.2.6 Consistent Help](https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html) (A) applies to help (*Help and documentation*). How a component is named in code is code-standard rule 18.

**Build.**
- [required] One component per job, used everywhere it applies; its behaviour follows code-standard rule 36.
- [required] Shared landmarks keep their box because the page grid is stated once (code-standard rule 46; [responsive: one page grid and one container element](../../code/responsive.md#one-page-grid-and-one-container-element)).
- [weak] A Figma component maps to one coded component: [figma handoff: the component inventory](../../code/figma-handoff.md#the-component-inventory).

**Check.** *Script:* `tools/ui-check/check.mjs: design-standard rule 2` measures a tab list's position across tab switches; could measure header and toolbar boxes across sibling templates, find two components doing one job, and list labels that differ for one action. *Judgement:* are these two problems really the same?

**Sources.** As linked; [Polaris](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/foundations/experience-values.mdx) "Familiar" and "Fix small mistakes and inconsistencies that erode trust".

---

## Recognition over recall, and asking once

**What good looks like**
- [moderate] The product reads what it already knows (the system, the project's settings) before asking.
- [required] What a journey asks meets [WCAG 3.3.7](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html).
- [weak] Where the set of answers is known, people pick from it instead of typing.
- [moderate] Options, recent values and current choices are visible, not remembered.

**How.** Read from the system first ([Apple Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data): "Don't ask people to enter information that you can gather automatically"). Ask for each piece once in a journey and pre-fill or offer carried-forward answers after that ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)). Offer choices over text entry where the answers are known: a menu of components, not a box needing an exact name. Show the current choice of a collapsed control (design-standard rule 12 names what "all" covers). Pre-filled data can be stale, so every carried-forward value has a visible way to change it.

**Cases**
- A tool asks for the project's language and library files when the project's context document already holds them → read them from the context; ask only if missing.
- A filter needs a component's exact name typed → a menu listing the components with counts (design-standard rule 11); recognition, not recall.
- A flow asks for an email on step one and again on the summary's contact section → carry it forward as a selectable or pre-filled value (3.3.7).
- A sign-in asks people to retype a code from another device with no paste → allow paste and autofill (3.3.8).

**Accessibility.** [3.3.7 Redundant Entry](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html) (A). [3.3.8 Accessible Authentication (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html) (AA) for sign-in. [1.3.5 Identify Input Purpose](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html) (AA) for personal fields. [3.3.2 Labels or Instructions](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html) (A). A visible label carries the name and a hint is a description, code-standard rule 15.

**Build.**
- [required] Personal fields carry `autocomplete` with their purpose token ([WCAG 1.3.5](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html)); known answers are a `select`, radios or a `datalist`, not a free `input`.
- [required] Carried-forward values are pre-filled `value`s the reader can change; the hint follows code-standard rule 15.
- [weak] Markup: [HTML semantics: forms markup](../../code/html-semantics.md#forms-markup).

**Check.** *Script:* could drive a flow and assert any value collected earlier is pre-filled or selectable later, and that personal fields carry `autocomplete`. *Judgement:* is the question needed at all, and does a list or free text fit the answers?

**Sources.** As linked; the W3C [COGA note](https://www.w3.org/TR/coga-usable/) objective "ensure processes do not rely on memory".

---

## Defaults

**What good looks like**
- [weak] Every control with a resting state declares a default: filters, tabs, sorts, toggles.
- [moderate] The default is what most people would choose, never the first alphabetically and never what serves the product at their expense.
- [weak] Clear and reset return exactly to the default.
- [weak] Options that change one view live on that view.

**How.** Choose each default from what most users need ([NN/g The Power of Defaults](https://www.nngroup.com/articles/the-power-of-defaults/): "pre-populate fields with the most common value"; people rarely change them, so the default is the design). For a filter bar, "All <things>" first, the most useful tab first, the commonest sort. Clearing filters returns to that state ([Carbon filtering](https://carbondesignsystem.com/building-blocks/core/patterns/filtering/)). Put view options where they act: [Apple Settings](https://developer.apple.com/design/human-interface-guidelines/settings) puts showing, reordering and filtering "in the screens they affect" and asks to "Minimize the number of settings". Some choices must be made consciously and get no default: Apple's line is "Never prepopulate a password field" ([Apple Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data)); the same holds for a destructive choice or a consent.

**Cases**
- A severity filter defaults to "Low" because it sorts first → default to all severities, or to the one most readers open with.
- A list's sort defaults to name when readers come to find what changed → default to most recent.
- `Clear filters` leaves the tab on the last file chosen → decide whether the tab is part of the default; clear restores the declared default state, nothing else.
- A consent checkbox arrives ticked → untick it; a default must never steer people against their interest (*honest*).
- A display density toggle sits in a global settings page → move it onto the table it changes.

**Accessibility.** [3.2.2 On Input](https://www.w3.org/WAI/WCAG22/Understanding/on-input.html) (A) applies to changing a default. A default selection must still be announced: its selected state is in the markup (code-standard rule 9 for states).

**Build.**
- [required] The default is the initial markup: `checked`, `selected` or `aria-selected="true"` on the default option, so it is announced (code-standard rule 9).
- [moderate] Clear is a link to the address with no parameters, or a form `reset` back to the declared values ([HTML semantics: search and filter forms](../../code/html-semantics.md#search-and-filter-forms)).

**Check.** *Script:* could check that every filter, tab set and sort has a declared default in its spec or initial markup, and that clear returns the URL and controls to it. *Judgement:* is the default what most people need?

**Sources.** As linked. NN/g's article dates from 2005; no newer source found contradicts it.

---

## Progressive disclosure

**What good looks like**
- [moderate] Common content and actions are on the first view; the rest is one step away.
- [moderate] No more than two levels of disclosure from a page's first view.
- [moderate] Every trigger says in text what it reveals.
- [weak] Disclosure is used sparingly, only where truncation is needed.

**How.** Split initial and secondary features from task analysis and frequency of use, and put the verdict first and the evidence behind one control. How deep, how the step is signalled and how to count levels across surfaces is [disclosure: progressive disclosure depth](../patterns/disclosure.md#progressive-disclosure-depth). Without script, a disclosure follows code-standard rule 20.

**Cases**
- Verdict-first pages, three levels across surfaces, an icon-only trigger → [disclosure: progressive disclosure depth](../patterns/disclosure.md#progressive-disclosure-depth).
- Usage shows most readers open the advanced section on every visit → promote it to the first view.
- Ten collapsed sections on one page → reconsider: a page that hides most of itself needs splitting or a better split.

**Accessibility.** [4.1.2 Name, Role, Value](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html) (A) for the trigger's expanded state: `details` gives it, and what `details` does not give is code-standard rule 19. [2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html) (AA) for the trigger's text. Hidden content stays hidden from every reader, code-standard rule 17.

**Build.**
- [required] A disclosure is code-standard rule 1's `details`, its `summary` text naming what opens, and held to code-standard rule 20.
- [required] What `details` does not give is code-standard rule 19; content a script hides follows code-standard rule 17.
- [weak] Markup: [HTML semantics: disclosure, dialogs and popovers](../../code/html-semantics.md#disclosure-dialogs-and-popovers).

**Check.** *Script:* could count nested disclosure levels from the first view and flag a third, and flag a trigger with no text name. *Judgement:* is the split right for what readers use most?

**Sources.** NN/g and Primer as linked from disclosure; [Polaris](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/foundations/experience-values.mdx): "Hide complexity where you can, but give people access to more sophistication if they need it."

---

## Onboarding and first run

**What good looks like**
- [moderate] The product is understandable by using it; onboarding, where needed, is short, optional and in context.
- [weak] The first run gives a welcome and one clear next action.
- [moderate] Anything skipped or dismissed does not return, and stays findable.
- [strong] **A single tip by default; a sequence only for a task of several steps.** Atlassian: "Ideally, spotlights should only have a single step", with multiple steps for "tasks that require multiple steps to complete" ([Atlassian onboarding](https://atlassian.design/components/onboarding/usage)); Fluent: sequenced teaching bubbles "to walk people through complex, multistep interactions only" ([Fluent TeachingBubble best practices](https://cdn.jsdelivr.net/npm/@fluentui/react-examples@8.34.4/src/react/TeachingBubble/docs/TeachingBubbleBestPractices.md)); Primer shows one teaching bubble at a time ([Primer feature onboarding](https://primer.style/product/ui-patterns/feature-onboarding/)); Apple prefers context-specific tips ([Apple Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding)).
- [moderate] **A sequence stays at about three steps, with its progress shown.** Fluent: "A maximum of no more than 3 sequenced teaching bubbles", each with "x of y" progress ([Fluent TeachingBubble best practices](https://cdn.jsdelivr.net/npm/@fluentui/react-examples@8.34.4/src/react/TeachingBubble/docs/TeachingBubbleBestPractices.md)); Atlassian: "Aim for 3-4 steps maximum" ([Atlassian onboarding](https://atlassian.design/components/onboarding/usage)).
- [weak] An announcement only when it is needed: Atlassian asks whether the message is needed at all ([Atlassian onboarding](https://atlassian.design/components/onboarding/usage)).

**How.** Prefer the empty states of a first run to a tour: each empty page says what will appear and the one action that fills it (*Empty states*). Where teaching is needed, use context-specific tips over a single flow and teach through interaction ([Apple Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding)); postpone nonessential setup. Give users "a clear next step at every point" ([Carbon Onboard](https://carbondesignsystem.com/building-experiences/onboard/)). For a feature introduced to existing users, show one teaching bubble at a time, no more than two alerts at once, and respect a dismissal ([Primer feature onboarding](https://primer.style/product/ui-patterns/feature-onboarding/)); offer dismiss at every step and ask whether the message is needed at all ([Atlassian onboarding](https://atlassian.design/components/onboarding/usage)). On a small screen a tip must not cover the control it explains.

**Cases**
- A new project's docs site has no snapshot and no audit yet → no tour; each overview's empty state says `No audit yet`, what it will show, and the one command or button that runs it.
- A product tour of seven steps on first sign-in → cut to one dismissible tip at the moment of first use, or none.
- A `What's new` banner reappears after being closed → store the dismissal; Primer: "Respect when a user dismisses a message." ([Primer feature onboarding](https://primer.style/product/ui-patterns/feature-onboarding/))
- Three feature teams each want a bubble on the same screen → one at a time, in order of what the reader needs first.
- A skipped tutorial can never be found again → link it from help.

**Accessibility.** [1.4.13 Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) (AA) for a tip shown on hover or focus. [2.4.11 Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) (AA) for a bubble over the focused control. [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) (A) for any auto-advancing tour. The tip's dismiss button meets figma-standard rule 26 in the design and is named in code (code-standard rule 18).

**Build.**
- [required] A tip is a `popover` or a toggletip whose dismiss `button` is named per code-standard rule 18; [accessibility: tooltips and toggletips](../../code/accessibility.md#tooltips-and-toggletips) owns the markup.
- [required] A dismissal is stored on an explicit action (code-standard rule 20); the first-run empty states follow code-standard rule 12.

**Check.** *Script:* could check that every tip and banner has a dismiss control, that a dismissed one stays gone on reload, and that no more than one bubble and two alerts show at once. *Judgement:* is onboarding needed, and what is the first meaningful action?

**Sources.** As linked. Atlassian, Fluent, Primer and Apple prefer a single, contextual tip; Fluent caps a sequence at three and Atlassian at three to four, so the earlier contest dissolves: both name the single tip as the ideal and the cap as the limit. NN/g calls upfront tours "push revelations" that "reveal new information out of context" ([NN/g onboarding tutorials](https://www.nngroup.com/articles/onboarding-tutorials/)) but gives no step count. No source found shows that longer tours are remembered. Fluent's figure is from its v8 TeachingBubble guidance. Atlassian's package is marked deprecated in favour of `@atlaskit/spotlight`; the guidance is still published.

---

## Announcing new and beta features

How a product tells people a feature is new or not finished: a "New" or "Beta" label, a phase banner, a what's-new panel. Tips and tours that teach a feature are [*Onboarding and first run*](#onboarding-and-first-run)'s, and a dismissal that must stay dismissed is too; interruptions in general are [*Notifications and interruptions*](#notifications-and-interruptions); the label's look is [badge](../components/badge.md); the banner's is [alert](../components/alert.md).

**Use when / don't use**
- [strong] **Announce only what changes the person's work.** Polaris: a feature is highlighted only when it has "all 3" of high business value, outsized value to the merchant and worth the distraction from the workflow ([Polaris new features](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/patterns/new-features/variants/default.mdx)); Carbon: "Prioritize updates that meaningfully impact user workflows" ([Carbon show what's new](https://carbondesignsystem.com/building-experiences/onboard/tutorials/show-whats-new-to-maintain-user-engagement)); Atlassian asks whether the message is needed at all ([Atlassian spotlight](https://atlassian.design/components/spotlight/usage)).
- [moderate] **Status messages come before feature news.** Cloudscape: "Always prioritize status notification over feature notifications" and "Don't use info flashbars for announcing new features" ([Cloudscape announcing new features](https://cloudscape.design/patterns/general/announcing-new-features/)); Polaris warns that badges and pips across sections become "Visual clutter" (Polaris new features).

**What good looks like**
- [strong] **"New" expires.** Cloudscape: a New label "should persist for 30 days only" (Cloudscape announcing new features); Polaris: it disappears when clicked, "5 days after they first saw it, or after 3 sessions" (Polaris new features); Primer: "Timebox to a maximum number of days" and "Specify a maximum number of impressions" ([Primer feature onboarding](https://primer.style/product/ui-patterns/feature-onboarding/)). The systems agree on expiry and differ on the number.
- [contested] **Whether "New" is a badge.** Cloudscape: "Don't use badges for labeling features as new" (Cloudscape announcing new features), with the label as a suffix to the name; Polaris "strongly advise[s] against using "new" badges or blue pips" inside sections. Atlassian's lozenge lists "New" among its promotional labels ([Atlassian lozenge](https://atlassian.design/components/lozenge/usage)); Spectrum's badge gives its accent variant to "new, beta, prototype, draft" ([Spectrum badge](https://spectrum.adobe.com/web/rsp/components/badge)); USWDS's tag is "To draw attention to new, important content", with "Don't overdo it" ([USWDS tag](https://designsystem.digital.gov/components/tag/)).
- [moderate] **"New" is information or accent, never success.** Spectrum's accent variant above, and Polaris's New badge uses the informational variant ([Polaris new badge](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/patterns-legacy/new-badge.mdx)); the colour roles are [visual: *Colour roles and semantics*](visual.md#colour-roles-and-semantics).
- [strong] **A beta or preview state shows where the feature is, beside its name.** PatternFly: "placed beside the title of the new feature or component—ideally to the right of the title" ([PatternFly label](https://www.patternfly.org/components/label/design-guidelines)); Cloudscape: "clearly communicate the feature's release state in the user's workflow", with a "Beta" label in the side navigation and on the page title ([Cloudscape announcing beta and preview features](https://cloudscape.design/patterns/general/announcing-beta-preview-features/)); Primer uses lifecycle labels on the feature ([Primer feature onboarding](https://primer.style/product/ui-patterns/feature-onboarding/)).
- [moderate] **A whole service in beta says so once, at the top, and it stays.** GOV.UK: services "must use the phase banner until they pass a live assessment", inside the header ([GOV.UK phase banner](https://design-system.service.gov.uk/components/phase-banner/)); Cloudscape: only "an entire service launch in beta or preview" takes a flashbar, persistent on the service's home page (Cloudscape announcing beta and preview features).
- [strong] **A beta label leads to more: what the state means and how to give feedback.** PatternFly: "Preview labels should be clickable" (PatternFly label), opening a popover with the limits and a learn-more link to dedicated documentation; Cloudscape: links "to learn more and to give feedback" (Cloudscape announcing beta and preview features); Primer: a label outside navigation includes "a Give feedback link" (Primer feature onboarding); GOV.UK's phase banner carries a feedback link, and its separate [feedback component](https://design-system.service.gov.uk/components/feedback/) (in trial) exists to overcome "potential 'banner blindness' of the phase banner".
- [weak] **What's new lives in a place the person opens.** Cloudscape: a feature notification button with an unread indicator opens a right-side drawer of features "released within 90 days or the latest three releases" (Cloudscape announcing new features). Carbon departs: it would "Trigger the Center as soon as users return after a release", reachable later from the Help menu (Carbon show what's new).

**How**
- [weak] **"New" and "Beta" never together** on one feature: "Don't use the New label together with Beta or Preview" (Cloudscape announcing beta and preview features).
- [weak] **An inline "New" mark carries no popover of its own**: Cloudscape: popovers "can create double-click targets or conflict with info links" (Cloudscape announcing new features); the explanation goes in the what's-new panel.
- [weak] **A preview is time-boxed.** Primer: "No feature should remain in preview for longer than 2 months unmonitored." (Primer feature onboarding)
- [weak] **One announcement surface at a time.** Carbon: "Avoid showing the Center and a Spotlight on the same day", and once a person interacts with a feature spotlight, "don't surface the same update again" (Carbon show what's new). The cap on tips at once is [*Onboarding and first run*](#onboarding-and-first-run)'s.
- [weak] Promotion is not announcement: Atlassian: don't "Use spotlights for upsells or other transactional messaging" (Atlassian spotlight).

**Cases**
- Every item in a side navigation carries a blue dot for a month after a big release → mark only pages that are entirely new (Cloudscape), and let each dot expire on click or after a few sessions (Polaris).
- A green "New" badge beside a menu item → the information or accent tone; green says success (Spectrum, Polaris).
- A beta feature's label is plain text with no explanation → make it a button that opens a popover saying what beta means here, with "Learn more" and "Give feedback" (PatternFly, Primer).
- A what's-new dialog opens on every sign-in after a release → an unread mark on a what's-new button, the panel opened on request (Cloudscape), the prompt shown once (Carbon).
- A service in public beta hides its phase banner on inner pages → the banner sits in the header on every page until the service goes live (GOV.UK).

**Accessibility**
- [required] [1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html) and [1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html): an unread dot or a coloured pip has a text equivalent (`New`, `2 unread`); "New" or "Beta" is a word, not a colour.
- [required] [2.1.2 No Keyboard Trap](https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html) for a feature prompt or a tour step.
- [required] [2.4.11 Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) for a prompt that opens over the page.

**Build**
- [moderate] *Elements:* "New" or "Beta" is text inside the feature's link, button or heading, so it is part of the accessible name (`Reports, Beta`); a beta label that explains itself is a `button` that opens a [popover](../components/popover.md) (PatternFly, Cloudscape above).
  ```html
  <h1>Reports <button type="button" class="label" data-tone="accent" popovertarget="beta-reports">Beta</button></h1>
  <div id="beta-reports" popover>…what beta means here… <a href="/docs/beta">Learn more</a> <a href="/feedback">Give feedback</a></div>
  ```
- [strong] *State as data:* each announcement has an id, a release date and a per-person seen or dismissed record; whether "New" shows is computed from them, never by hand. Cloudscape's feature notifications keep a seen state per feature id, Polaris's expiry counts sessions and clicks, Primer's caps impressions (sources above); storing a dismissal is code-standard rule 20.
- [weak] *What's new:* a `button` named with its unread count opens a [drawer](../components/drawer.md); Cloudscape's prompt beside it is a `role="dialog"` with `aria-labelledby` that moves focus to its close button.
- [weak] *Phase banner:* a paragraph inside the site `header`, with no role and no dismiss control, as in GOV.UK's template ([govuk-frontend phase banner](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/phase-banner/template.njk)).
- [moderate] *A step that introduces a feature is a dialog that takes focus.* Atlassian's spotlight is a `role="dialog"` popover whose close button takes focus ([Atlassian spotlight](https://atlassian.design/components/spotlight/)), and Fluent's teaching popover traps focus by default ([Fluent TeachingPopover](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-teaching-popover/library/README.md)).

**Check**
- *Script* could: list every "New" mark with its release date and flag one past the project's expiry; flag a "New" and a "Beta" on one feature; assert a dismissed announcement stays gone on reload; flag an unread dot with no text equivalent.
- *Judgement:* does this release change the person's work enough to interrupt it at all?

**Sources.** Cloudscape (two announcing patterns), Polaris (new features, and the legacy new-badge page), Primer (feature onboarding), PatternFly (label), GOV.UK (phase banner, feedback, frontend template), Carbon (show what's new), Atlassian (spotlight, lozenge), Spectrum (badge; its coach mark page no longer answers, so its view on focus is left out), USWDS (tag) and Fluent (teaching popover source), as linked. Only Cloudscape and Polaris give an expiry number, and they differ (30 days; 5 days or 3 sessions). Material 3's badge is for unread counts only and GOV.UK's tag is for status; neither covers "New". Carbon's figure on unnoticed features and Adobe's research claim are unsourced and left out. Carbon's IBM-internal coach mark guidance and Primer's lifecycle-labels page could not be read.

---

## Empty states

**What good looks like**
- [moderate] No data-bearing region is ever blank, and each empty state says which kind it is, why, and the way on.

**How.** Plan the empty states of a journey with its full states, not after: a first run is a sequence of empty pages (*Onboarding*), a filter can lead to nothing, a source can fail. The kinds, their copy and their action are [feedback: empty states](../patterns/feedback.md#empty-states); preventing dead ends at the filter is [filtering: unavailable options](../patterns/filtering.md#unavailable-options).

**Cases**
- A `nothing yet` message on a `nothing matches` screen → it tells the reader to create what they already have; the kinds are distinct ([feedback: empty states](../patterns/feedback.md#empty-states)).

**Accessibility.** As in [feedback: empty states](../patterns/feedback.md#empty-states) (1.3.1, 4.1.3); a region swap keeps the reader's place by code-standard rule 14.

**Build.**
- [required] The empty state follows code-standard rule 12.
- [required] A swap into or out of it follows code-standard rule 14 and announces the result ([accessibility: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages)).

**Check.** *Script:* see [feedback: empty states](../patterns/feedback.md#empty-states). *Judgement:* does every journey reach an empty or failed state with a way on?

**Sources.** [NN/g empty states](https://www.nngroup.com/articles/empty-state-interface-design/): "Totally empty states cause confusion about how and whether the system is working"; Carbon and Primer as linked from feedback.

---

## Degraded, offline and error states

**What good looks like**
- [weak] When part of a page fails, the rest renders and works.
- [weak] What is missing is named plainly, in its place; nothing pretends.
- [weak] An unknown figure is hidden, never shown as zero.
- [weak] Global navigation always renders.

**How.** Sort each page's sections into primary (essential for the page to be useful) and secondary ([Primer degraded experiences](https://primer.style/product/ui-patterns/degraded-experiences/)). If a secondary section fails, replace it with a short message and a warning icon and keep the rest; if a primary section fails, show an error page. Do not conceal or downplay that something is wrong, and avoid making people think they have lost data. Cap a page at five outage messages; past that, it is an error page. A count that cannot be fetched is hidden, because zero is a claim ([data: numbers](../patterns/data.md#numbers)). Never suppress the global header. A control that is non-functional because a service is down is treated by cause ([interaction: disabled, hidden or read-only](interaction.md#disabled-hidden-or-read-only)): it stays reachable and says what happened when used, never a silent disabled state. Never render `undefined`, `NaN` or an empty template slot. Say why it failed when the layer below knows (code-standard rule 61), and keep the no-script path working (code-standard rule 20). No design system checked publishes offline guidance for web tools; treat a lost connection as an outage of every remote section, keep what is already on screen, and say that the page is not current.

**Cases**
- A page assembles a snapshot, an audit record and a parity report, and the parity report is missing → render the other two and put `Parity report unavailable` in its section; never a blank card.
- A findings count fails to load → hide the number; `0 findings` would tell the reader there is nothing to fix.
- A `Run audit` button whose service is down → keep it reachable; on press, say the service is unreachable and when to retry. This differs from design-standard rule 5, which disables a choice that leads to nothing that exists; here something exists and cannot be reached.
- Six sections fail at once → one error page, not six warnings.
- The connection drops while a reader works through a list → keep the list, mark it as last updated at the time of loss (*Trust and provenance*), and retry quietly.

**Accessibility.** [3.3.1 Error Identification](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html) (A). [1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) (A): the warning icon and the words carry it. [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) (AA) for an error that appears in place (a [code candidate](../../code/candidates.md)). The icon is decorative beside its text, code-standard rule 18.

**Build.**
- [weak] Each section renders independently: a failed source renders a message in its own slot, and a count that cannot be fetched is not rendered at all.
- [required] The message's reason follows code-standard rule 61; the warning glyph beside its text follows code-standard rule 18.
- [required] Error handling in script: [JavaScript: errors and an envelope's success flag](../../code/javascript.md#errors-and-an-envelopes-success-flag); the no-script path stays whole (code-standard rule 20).

**Check.** *Script:* could render every page with each data source removed in turn and assert navigation and the remaining sections render, a missing count is absent rather than zero, no `undefined` or `NaN` appears, and no more than five outage messages show. *Judgement:* which sections are primary?

**Sources.** Primer as linked; it is the only design-system guidance found on degraded states.

---

## State persistence and restore

**What good looks like**
- [strong] The address holds what a reader would expect Back, reload and a shared link to keep: the tab, the filters, the search, the sort.
- [moderate] Reload restores the view exactly; a shared link opens the same rows for the recipient.
- [moderate] Back undoes the last change the reader perceived as a new view.
- [weak] Unsaved work survives a failed save and, where it is cheap, a reload.

**How.** Write tab, filters, search and sort into the query string or fragment as they change. Push a history entry for each change the reader would perceive as a new view (a filter applied, a tab switched) so Back removes it; replace the entry for minor changes such as each keystroke in search ([Baymard back button](https://baymard.com/blog/back-button-expectations): "Tapping 'Back' after applying filters should begin removing the applied filters"). Read the address on load and set every control from it. A filter bar built as a GET form puts its state in the address with no script at all, which is code-standard rule 20's no-script path doing this work for free. Treat parameter names as a public interface: a link already sent breaks when one is renamed ([NN/g URL as UI](https://www.nngroup.com/articles/url-as-ui/)). Restore as much detail as practical, down to scroll position ([Apple Launching](https://developer.apple.com/design/human-interface-guidelines/launching)). Keep a form's data when a save fails ([Primer saving](https://primer.style/product/ui-patterns/saving/)).

**Cases**
- A shared link that loses its filters → [filtering: filters in the address](../patterns/filtering.md#filters-in-the-address).
- Reloading a page resets it to the first tab → the tab belongs in the address ([GOV.UK tabs](https://design-system.service.gov.uk/components/tabs/) update the fragment so Back returns to the previous tab).
- Typing in search creates a history entry per keystroke → [search: the query in the address](../patterns/search.md#the-query-in-the-address).
- A parameter is renamed from `area` to `category` in a release → accept the old name and rewrite it; links in tickets and chats depend on it.
- A filter change swaps the list and focus is lost → keep the reader's place (code-standard rule 14).

**Accessibility.** [2.4.3 Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) (A) and code-standard rule 14 after a restore or a live swap. [3.2.2 On Input](https://www.w3.org/WAI/WCAG22/Understanding/on-input.html) (A) for a filter that reloads the page or moves focus. [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) (AA) for the new result count.

**Build.**
- [required] Filters, tab, search and sort are query parameters, written with no script per code-standard rule 20; a script uses `history.pushState` for a new view and `replaceState` for keystrokes.
- [required] On load, every control is set from the address; a swap follows code-standard rule 14.
- [weak] Detail: [JavaScript: state in the address and history](../../code/javascript.md#state-in-the-address-and-history) and [saving automatically](../../code/javascript.md#saving-automatically).

**Check.** *Script:* could set each filter, tab and sort, reload, and assert the same controls and rows; press Back after a filter change and assert the previous state; load a saved URL and assert it opens the stated view. *Judgement:* which changes count as a new view?

**Sources.** As linked. Baymard found 27% of sites in its benchmark failed the Back expectation for filtering and sorting. Smashing's Friedman (commentary) says the same from practice: "keep the settings of filtering upon refresh, or navigation" ([Designing Filters That Work](https://www.smashingmagazine.com/2021/07/frustrating-design-patterns-broken-frozen-filters/)).

---

## Trust and provenance

**What good looks like**
- [required] A page built from data carries design-standard rule 1's caption, written as [data: provenance and freshness](../patterns/data.md#provenance-and-freshness) says.
- [weak] The date is computed from the data, never typed into copy.
- [weak] When the source has changed since the figures were taken, the page says so.
- [moderate] What the tool cannot do, and what a model judged rather than a script measured, is labelled.

**How.** Follow design-standard rule 1 for the caption; its form, dates and multiple sources are [data: provenance and freshness](../patterns/data.md#provenance-and-freshness). This section adds what trust needs beyond the caption. When the source has moved on (a design file edited since its snapshot), add that to the caption, which is Polaris's "Be transparent about what features and tools can or can't do" ([experience values](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/foundations/experience-values.mdx)). Label machine-judged output and give a way to see why, following [Carbon for AI](https://carbondesignsystem.com/guidelines/carbon-for-ai/): explanations shown "only when needed or requested", and the AI styling never used as decoration. Decide what counts as stale per source and say it in the caption when it is.

**Cases**
- Source in the lede, a typed date, two sources of different ages → [data: provenance and freshness](../patterns/data.md#provenance-and-freshness).
- The design file has been edited since the snapshot behind a page → add `(the file has been edited since)` to the caption.
- Audit findings come from a script and from a model, mixed in one list → label the model-judged ones and link to the reasoning.

**Accessibility.** [1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) (A): the caption is tied to the page heading and the date is a `time datetime`. [1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) (A): a stale warning is words, not only colour.

**Build.**
- [moderate] The caption is a `p` directly under the `h1`, with the date as `time datetime="…"` computed from the source record, never typed.
- [required] Where it is computed is code-standard rule 29; a stale or model-judged mark is words, not only a colour.

**Check.** *Script:* could check that every page showing recorded figures renders a provenance caption under its `h1`, that its date matches the source record, and that model-judged findings carry a label. Today the rule is read at review (`tools/toolkit-check/closing.mjs`, design-standard rule 1). *Judgement:* what counts as stale here, and how loud should the warning be?

**Sources.** Polaris and Carbon as linked. No design system checked publishes a rule that a dashboard state when its data was last updated; the caption is practice supported in principle (Polaris transparency, Carbon explainability, NN/g on system status). The toolkit follows design-standard rule 1, which a run on a docs site admitted.

---

## Attention hierarchy across a page

Which thing on a screen gets the attention, decided from the user's need. How the emphasis is then spent (one primary action, accent only where action is, turning neighbours down) is [visual: *Emphasis and the attention budget*](visual.md#emphasis-and-the-attention-budget); where the eye lands first is [visual: *Composition of an app page*](visual.md#composition-of-an-app-page-header-content-and-the-first-focal-point).

**What good looks like**
- [weak] Each screen has one thing it must make obvious, written next to its need line, and that thing gets the emphasis.
- [weak] The visual order of emphasis matches the information order: NN/g, "Visual hierarchy should reflect information hierarchy" ([NN/g local navigation](https://www.nngroup.com/articles/local-navigation/)).

**How.** Name the one thing per screen (the next piece of work, what got worse, what blocks a release) and give it the only primary emphasis. Order headings by importance and keep the outline in order. Without a stated rule emphasis inflates, because every stakeholder lobbies for theirs; write the screen's one thing next to its need line.

**Cases**
- An audit dashboard colours every row by severity, badges every card and puts a primary button in each → keep severity as a mark, make one summary (`4 new blockers since the last audit`) the emphasis, and one primary action.
- A brand accent colours section headings, links and the main action alike → reserve it for the action.
- Squinting at the page, the eye lands on a decorative illustration → demote it; the most important thing is the most visible (*clear words, clear hierarchy*).

**Accessibility.** 1.4.1 Use of Color (A): emphasis and severity are never colour alone. 1.3.1 (A) and 2.4.6 (AA): the heading outline expresses the hierarchy, code-standard rule 1. Visible focus on the emphasised control is figma-standard rule 31 in the design.

**Build.**
- [required] The order is carried by code-standard rule 1's heading outline; button rank and accent tokens are visual *Emphasis*'s Build.

**Check.** *Script:* could compare the heading outline's order with the order of emphasis on the screen. *Judgement:* what deserves the top of this screen?

**Sources.** NN/g as linked; the accent and primary-action sources are visual *Emphasis*'s.

---

## Notifications and interruptions

**What good looks like**
- [weak] Every notification type has an urgency level on a written scale, and is sent at that level.
- [weak] Information people can read at leisure lives on the page they visit anyway.
- [weak] Permission is asked at the moment the reason is clear, never on first launch by default.
- [weak] People can change notification settings inside the product.

**How.** Write a scale of urgency for the product (Apple's four interruption levels run from Passive to Critical) and give each notification type one level ([Apple Managing notifications](https://developer.apple.com/design/human-interface-guidelines/managing-notifications): "Build trust by accurately representing the urgency of each notification"). Default to Passive: show it on the page. Interrupt only for what blocks the reader's work. Get permission before sending any notification, and ask "when people first access the specific function" that needs it ([Apple Onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding)). Offer settings in the product. Keep to two in-page alerts at a time ([Primer feature onboarding](https://primer.style/product/ui-patterns/feature-onboarding/)). How long a toast stays and how it is dismissed is [toasts](../components/toast.md#toasts); the notifications centre is [feedback: notifications centre](../patterns/feedback.md#notifications-centre).

**Cases**
- `The audit finished` pops a modal → Passive: update the page and show a status message; no modal.
- A release-blocking change is detected → the one case that justifies a prominent interruption, and it does not auto-dismiss.
- A browser notification prompt appears on first visit → remove it; ask when the reader turns on `notify me when the audit finishes`.
- Four banners stack at the top of a page → keep the most urgent two, move the rest to where they belong.
- A reader cannot turn off a digest email from the product → add the setting.

**Accessibility.** [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) (AA) for a passive update (a [code candidate](../../code/candidates.md)). [2.2.1 Timing Adjustable](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html) (A) for a message with an action. [2.2.4 Interruptions](https://www.w3.org/WAI/WCAG22/Understanding/interruptions.html) (AAA). [1.4.13 Content on Hover or Focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) (AA) for anything that appears on hover.

**Build.**
- [moderate] A passive update is written into a `role="status"` region present from first paint; only a blocking one uses `role="alert"` ([accessibility: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages)).
- [moderate] A message that interrupts is a `dialog`; one with an action does not dismiss on a timer. The permission request runs only from the user's own action.

**Check.** *Script:* could check that each notification type declares a level, that no permission request fires before the related feature is used, that an in-product setting exists, and that no more than two alerts show at once. *Judgement:* is the level assigned honest?

**Sources.** Apple and Primer as linked.

---

## Help and documentation in the product

**What good looks like**
- [weak] Screens are clear enough to need little help; help sits where the question arises.
- [weak] Help is searchable, task-shaped, in concrete steps, and short.
- [required] Help that repeats across pages keeps its place: the same relative order, [WCAG 3.2.6](https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html).
- [weak] Every unfamiliar term and every finding links to an explanation that resolves.

**How.** Aim first for a screen that needs no help, then add contextual "pull" help the reader asks for over messages pushed at everyone ([NN/g heuristic 10](https://www.nngroup.com/articles/help-and-documentation/): help should be "easy to search, focused on the user's task, list concrete steps to be carried out, and not be too large"). Link each finding to what its check means and how to fix it; that is reactive help at the moment of need. Write procedures as numbered steps. Keep the help link, contact or self-help entry in the same place in every template (3.2.6). Treat a heavily used help link as a sign the screen needs fixing (commentary). Stale inline help is worse than none because it is trusted, so help that names a rule or a figure cites it rather than copying it.

**Cases**
- An audit finding says what is wrong and nothing more → link it to a short explanation of the check and the fix.
- A term such as "waiver" appears with no explanation on a dashboard → link it to its definition, or explain it inline once.
- The help link sits in the footer on one template and the header on another → one place on every page (3.2.6).
- A help page is one long essay → split it into task-shaped pages with numbered steps.
- Analytics show most readers open the same help item from one screen → fix the screen.

**Accessibility.** [3.2.6 Consistent Help](https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html) (A) does not require help, only that help does not move. [3.3.5 Help](https://www.w3.org/WAI/WCAG22/Understanding/help.html) (AAA). [2.4.4 Link Purpose (In Context)](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html) (A): "Learn more" says about what. [3.3.2 Labels or Instructions](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html) (A): instructions come before the field, not only in the error.

**Build.**
- [required] Help is an `a href` with text that names its subject, in the same landmark and order in every template (code-standard rule 3).
- [required] A finding's explanation link points at a stable id that resolves; instructions before a field follow code-standard rule 15 ([accessibility: accessible names and descriptions](../../code/accessibility.md#accessible-names-and-descriptions)).

**Check.** *Script:* could check that every finding type links to an explanation that resolves, and that the help entry sits in the same order across templates. *Judgement:* could this screen be clear enough to need no help?

**Sources.** NN/g and W3C as linked; Carbon's lifecycle gives "Get help" its own stage ([Universal Experiences](https://carbondesignsystem.com/building-experiences/overview/)).

---

## Performance as UX

**What good looks like**
- [moderate] Every press is acknowledged at once, even when the result takes longer.
- [moderate] Fast responses show no loading indicator at all.
- [moderate] Waits of a few seconds show an indeterminate indicator; longer ones show progress and a way to stop or carry on elsewhere.
- [required] Content that arrives late follows design-standard rule 2.

**How.** The thresholds (instant, about a second, ten seconds) and what each shows are [interaction: response times](interaction.md#response-times-and-perceived-performance); the indicators are [feedback: loading](../patterns/feedback.md#loading). What loads late is design-standard rule 2's. Across screens, perceived speed is also order: render the primary content first and let secondary sections follow (*Degraded states*).

**Cases**
- An audit takes 40 s → show determinate progress, let the reader leave the page, and notify passively when done (*Notifications*).
- A page waits for every source before showing anything → render the primary section as soon as it is ready.

**Accessibility.** [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) (AA) for progress and completion, with `aria-busy` on the region while it loads ([code candidates](../../code/candidates.md)). [2.2.1 Timing Adjustable](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html) (A) if anything times out. [2.3.3 Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) (AAA) and the reduced-motion form of an indicator (the accessibility file). Focus survives a region swap, code-standard rule 14.

**Build.**
- [required] The region that loads carries `aria-busy="true"` until it settles, and the outcome is written to a status region (code-standard rule 14).
- [moderate] Late content reserves its space; primary sections are in the first response and secondary ones follow. Detail: [performance: core web vitals](../../code/performance.md#core-web-vitals) and [layout stability in code](../../code/performance.md#layout-stability-in-code).

**Check.** *Script:* could render a page with one slow source and assert the primary section renders before it; the timing checks are [interaction: response times](interaction.md#response-times-and-perceived-performance). *Judgement:* which content is primary and should arrive first?

**Sources.** [NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/) and [Primer loading](https://primer.style/ui-patterns/loading); where sources disagree on the thresholds, [interaction: response times](interaction.md#response-times-and-perceived-performance).
