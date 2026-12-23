# Content: what an interface says

The fundamentals of interface text, for building a page or a design and for auditing one: voice, reading level, structure, terminology, the microcopy of buttons, links, errors, empty states and confirmations, form text, filter and menu labels, mechanics (capitalisation, punctuation, numbers and dates), localisation, inclusive language, abbreviations, alt text and AI disclosure. It serves design-standard's principles *clear words, clear hierarchy*, *show state and give feedback*, *people in control, mistakes forgiven* and *for everyone, in any context*, and it applies design-standard rule 10 (a finding says what changed and what it does to people), design-standard rule 11 (a choice says how much it leads to) and design-standard rule 12 (a collapsed menu's first option names what "all" covers), with design-standard rule 1 (where figures come from) where a page title carries a caption. Sources are linked inline; where they disagree, each section says which way the toolkit goes.

**Dialect.** toolkit-standard §D 20 owns the dialect of generated words. Spelling, the serial comma, date order and time format all key off that one setting.

---

## Voice and tone

**What good looks like**
- [strong] Voice is a few fixed traits; tone shifts with the moment ([Mailchimp](https://styleguide.mailchimp.com/voice-and-tone/), [Atlassian](https://atlassian.design/foundations/content/voice-tone)).
- [weak] Traits are written as pairs that name the failure on each side: "clear but not cold" ([Primer](https://primer.style/product/getting-started/foundations/content)).
- [moderate] No humour in errors, waiting or failure (Primer); "delight means little flourishes, not humor or being cheeky" (Atlassian).

**How:** take the voice from the project's context document if it states one; otherwise default to plain, direct, specific, calm. Write tone per situation, never per adjective: error, waiting, success, empty, destructive confirmation. Error, failure and finding text carries no apology, interjection or exclamation mark.

**Cases:**
- A failed save reads `Oops! Something went wrong 😕` → `Changes not saved. Check your connection and try again.` Tone drops warmth in failure, and the reader needs the fix.
- A success toast says `Woohoo, you did it!` on a routine save → `Saved`. Routine success is quiet; celebration is for rare milestones, if anywhere.
- A docs site mixes "we" and impersonal voice page to page → pick one in the voice notes and apply it everywhere; voice is the constant.

**Accessibility:** no criterion governs voice. Calm, literal text helps people with cognitive disabilities, which [W3C COGA](https://www.w3.org/TR/coga-usable/) supports.

**Build:**
- [weak] No code counterpart beyond keeping the strings in one place where they can be reviewed as a set ([i18n: strings a translator can work with](../../code/i18n.md#strings-a-translator-can-work-with)).

**Check:** *Script* could flag "Oops", "Uh-oh", "Whoops" and "!" in error, failure and finding strings. *Judgement:* does each message fit its moment, and which side of a trait pair did it fall off?

**Sources:** all systems agree on the voice/tone split. Atlassian prefers "we" in errors to avoid blame; the toolkit follows GOV.UK's subjectless form (see *Error messages*).

---

## Plain language and reading level

**What good looks like**
- [moderate] Interface copy at grade 7–8 or lower; documentation for designers and engineers at grade 8–9; grade 12 the ceiling for dense reference. This section owns the toolkit's reading levels; other pages link here.
- [weak] Sentences under 25 words, 15–20 as the aim; paragraphs of at most five sentences.
- [weak] Technical terms that are the users' own (variant, token, snapshot) are explained where uncommon, not counted against the score.

**How:** run a grade formula only on prose of a paragraph or more. A formula means nothing on a button, label or table cell, where one technical noun swings the score; hold microcopy to sentence length and word choice instead. Prefer short words (`buy` over `purchase`, `help` over `assist`, `use` over `utilise`). Explain an uncommon technical term at first use, inline or by a glossary link. Never paraphrase away a term the audience uses; jargon is the tool's own vocabulary, which *Terminology* covers.

**Cases:**
- A component page's overview scores grade 14 → split the long sentences and swap the long words until it reaches 8–9; past 12 even experts pay too much effort ([NN/g](https://www.nngroup.com/articles/plain-language-experts/)).
- A table cell `DTCG alias` scores grade 16 → ignore the score; the string is two words the audience knows.
- A reference page on token resolution needs grade 11 to stay precise → acceptable under the ceiling; add a one-line summary at the top at grade 8.

**Accessibility:** [WCAG 3.1.5 Reading Level](https://www.w3.org/WAI/WCAG22/Understanding/reading-level.html) (AAA) names lower secondary education as its level. Not a conformance target, but the only standard that names a level, and it agrees with the systems.

**Build:**
- [weak] No code counterpart; strings kept in one place, outside templates, are what a reading-level script can read ([i18n: strings a translator can work with](../../code/i18n.md#strings-a-translator-can-work-with)).

**Check:** *Script* could flag sentences over 25 words (warn over 20), paragraphs over five sentences, a long-word substitution list, and a grade over 12 on prose blocks (9–12 advisory). *Judgement:* is a flagged term the users' word or the tool's, and is the short version actually clearer?

**Sources:** Primer and [Shopify](https://shopify.dev/docs/apps/design/content) say grade 7; [Atlassian](https://atlassian.design/foundations/accessibility) says ages 12–14; NN/g allows experts 10–12 and calls past 12 too much. [GOV.UK](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-language/) gives the 25-word sentence and five-sentence paragraph. The often-quoted GOV.UK reading age of 9 comes from a retired page; the toolkit does not use it.

---

## Scannability and hierarchy

**What good looks like**
- [moderate] The conclusion comes first: inverted pyramid per page, per section and per row.
- [moderate] Keywords front-loaded in headings, list items, table entries and paragraphs ([Microsoft](https://learn.microsoft.com/en-us/style-guide/scannable-content/)).
- [moderate] Headed chunks, one idea per paragraph, parallel structure in lists.

**How:** write the first sentence of every section as its answer. Start each heading and list item with the word a scanner looks for. Keep list items grammatically parallel (all start with a verb, or none do). Paragraphs three to seven lines (Microsoft). Provenance and context never open a message about something else; where a page states its source is design-standard rule 1.

**Cases:**
- Every row of a findings table starts with its snapshot date → once in the caption, change first ([data: provenance and freshness](../patterns/data.md#provenance-and-freshness); *Messages a tool writes about findings*).
- A section opens with two paragraphs of background before saying what to do → move the instruction up, background below.
- A list mixes `Configure the token build` with `Token naming` and `How breakpoints work` → make them parallel, or split the list.

**Accessibility:** [1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) and [2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html) (AA) apply to the hierarchy and its headings ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)). Heading markup is code-standard rule 1.

**Build:**
- [required] The content's headings, lists and key–value data are marked up per code-standard rule 1.
- [weak] Markup: [HTML semantics: headings and the outline](../../code/html-semantics.md#headings-and-the-outline) and [lists, description lists and figures](../../code/html-semantics.md#lists-description-lists-and-figures).

**Check:** *Script* could check heading levels never skip (code-standard rule 1 owns it in code), no heading ends in a full stop or colon, paragraph length, list items parallel by first-word class (heuristic), and no row text starting with a date or snapshot reference. *Judgement:* is the first sentence really the conclusion?

**Sources:** [NN/g](https://www.nngroup.com/articles/how-users-read-on-the-web/) found 79% of test users scanned and 16% read word by word; the study is old, and every system repeats its advice. Commentary: a page written entirely in front-loaded fragments reads as slogans; keep prose where an argument must be followed.

---

## Terminology

**What good looks like**
- [strong] One name per thing, and one thing per name ([Microsoft](https://learn.microsoft.com/en-us/style-guide/global-communications/writing-tips)).
- [strong] The users' words, taken from what they search for and say ([GOV.UK Service Manual](https://www.gov.uk/service-manual/design/writing-for-user-interfaces)).
- [moderate] A kept glossary of preferred terms and rejected variants that a check reads ([Apple](https://developer.apple.com/design/human-interface-guidelines/writing)).

**How:** before writing, read the project's context document for its terminology; a stated term (a brand spelling, a user-facing word for a concept the code calls something else) is binding. Keep preferred term, rejected variants and proper nouns in one glossary. A toolkit has two vocabularies, the users' (component, variant, token, library) and its own (rule ids, stage names, record keys); the second must never reach rendered text. When two words are really two concepts, define both.

**Cases:**
- A page says "delete" in the button, "remove" in the toast and "discard" in the dialog for one action → one verb throughout.
- A kebab-case rule id in a row → internal vocabulary; rewrite it (*Messages a tool writes about findings*).
- The code's identifier for a request differs from the word users see → the UI shows the users' word; the identifier stays in code.

**Accessibility:** consistent naming supports [3.2.4 Consistent Identification](https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html) (AA) ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)).

**Build:**
- [weak] Rendered words come from one string source the glossary lint reads; rule ids and record keys stay in data attributes or values, never in visible text ([i18n: strings a translator can work with](../../code/i18n.md#strings-a-translator-can-work-with)).

**Check:** *Script* could lint rendered text against the glossary's rejected variants, flag kebab-case or record-key patterns in visible text, and check proper-noun capitalisation. *Judgement:* is this the word users actually use?

**Sources:** unanimous across Apple, Shopify, Mailchimp, Microsoft and [Carbon](https://carbondesignsystem.com/guidelines/content/terminology/). Commentary: a long banned-synonym list false-positives where a synonym is a different concept; allow-list those.

---

## Headings and page titles

**What good looks like**
- [moderate] A heading says what the section holds, in sentence case, with no terminal full stop or colon.
- [weak] The page title names the page's subject and matches the navigation item that leads to it.
- [required] A page built from data takes its caption and lede from design-standard rule 1.

**How:** front-load the distinguishing word (`Button: accessibility`, not `Accessibility for the button component`). Keep the document `<title>` specific first, site name last. One `h1` per page, matching the visible title (code-standard rule 1). Don't put counts or status in a heading where they will go stale; put them in the caption or the body. Short headings, but long enough to make sense out of context, since screen-reader users list headings alone.

**Cases:**
- Three tabs' pages all have the `<title>` `Dashboard` → `Audits · Dashboard`, `Changes · Dashboard`; a tab bar of identical titles is unusable.
- A section heading reads `Overview:` → drop the colon.
- A page lede begins with its source → move it to the caption ([data: provenance and freshness](../patterns/data.md#provenance-and-freshness)).

**Accessibility:** [2.4.2 Page Titled](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html) (A) and [2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html) (AA) apply to the title and headings ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)). Heading structure in markup is code-standard rule 1.

**Build:**
- [required] `<title>` is specific first, site name last; the `h1` (code-standard rule 1) matches the visible title.
- [weak] Markup: [HTML semantics: document metadata](../../code/html-semantics.md#document-metadata) and [headings and the outline](../../code/html-semantics.md#headings-and-the-outline).

**Check:** *Script* could check every page has a non-empty, unique `<title>` whose first part matches its `h1`, no heading ends in punctuation, and headings are sentence case. Caption presence is reviewed under design-standard rule 1. *Judgement:* read only the headings: do they outline the page?

**Sources:** sentence case and no terminal punctuation from [Microsoft](https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice) and [GOV.UK](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/style-guides/a-to-z-style-guide/).

---

## Explanatory text and restraint

**What good looks like**
- [strong] A page, panel or section starts with no explanatory text; a lede, description or hint is added only where people would otherwise get stuck or choose wrong. GOV.UK: "only add help text if user research shows that you need it" ([Service Manual](https://www.gov.uk/service-manual/design/writing-for-user-interfaces)); W3C: "Too much information or instruction can be just as harmful as too little" ([Understanding 3.3.2](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html)); Apple: "Check each word to be sure it needs to be there" ([HIG: Writing](https://developer.apple.com/design/human-interface-guidelines/writing)); Microsoft: "just enough information to make decisions confidently" ([Top 10 tips](https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice)).
- [strong] Headings and labels carry the meaning, and a short one is enough: "A word, or even a single character, may suffice" ([Understanding 2.4.6](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html)); on a one-question page "the heading is enough to indicate the purpose" (Understanding 3.3.2), and GOV.UK makes the question the page heading ([question pages](https://design-system.service.gov.uk/patterns/question-pages/)); NN/g: "if users see only the first 2 words, they should still get the gist" ([F-shaped pattern](https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/)). How to word them is *Headings and page titles*.
- [strong] Most of a description goes unread: people read "at most 28% of the words" on a visit, about 20% more likely ([NN/g](https://www.nngroup.com/articles/how-little-do-users-read/)), and "most people scan text instead of reading everything" ([Atlassian](https://atlassian.design/foundations/content/designing-messages/success-messages)). Whatever must be known goes in the heading, the label or the control, never only in the lede.
- [weak] Text that explains how the interface works is a sign the interface needs fixing, not more words: "Fix the interface so it does not need explaining" ([GOV.UK Service Manual](https://www.gov.uk/service-manual/design/writing-for-user-interfaces)); DWP, which builds on GOV.UK and counts once, says that if you need more text, "it's probably because the question is confusing" ([DWP hint text](https://design-system.dwp.gov.uk/guidance/hint-text/)).
- [moderate] A description never repeats its heading or what the screen already shows: "Avoid duplicating content, such as adding a page title under the page Title bar" ([Shopify app design](https://shopify.dev/docs/apps/design/content)); GOV.UK sets one question as the heading so screen-reader users hear it once (question pages).
- [weak] Where a lede is earned, it is one line on what the person can do on the page, not a tour of what sits below it ([Learning Equality](https://design-system.learningequality.org/pageheader): "a one-line summary of what the user can accomplish"). On a page built from data, the lede is design-standard rule 1's.
- [moderate] Information most people need stays visible; what only some need goes behind a disclosure or a link: GOV.UK details is for "information that only some users will need" and never hides what "the majority of your users will need" ([details](https://design-system.service.gov.uk/components/details/)); PatternFly sends "non-imperative information" to a popover ([helper text](https://www.patternfly.org/components/helper-text/design-guidelines)).
- [moderate] Helper text carries what the person must know to complete the field (a format, a limit, where to find the answer), never a definition of the field: PatternFly, "Do not use helper text to explain what a form field is" ([PatternFly](https://www.patternfly.org/components/helper-text/design-guidelines)); GOV.UK, hint text "helps the majority of users answer the question" (question pages). Hint length and placement are *Labels, hints and placeholder text in forms*.
- [strong] Filler is cut: no `please note`, `simply`, `just`, `easy`, `now`, `below you will find`. GOV.UK: "no need to say 'please' or 'please note'" and "You do not usually need the word 'now'" (Service Manual); Primer: "Do not say that something is 'easy', 'quick', or that the user 'just' needs to do something" ([content](https://primer.style/product/getting-started/foundations/content)); [Microsoft](https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice): "Prune every excess word".

**How:** draft the screen with headings, labels and controls only, then read it cold and add text only where you stalled. Ask of each lede or description: does it say something the heading cannot, and would anyone act differently without it? If not, delete it. When an explanation keeps growing, change the structure instead: rename the heading, split the section, reword the question. Order a description that stays the way *Scannability and hierarchy* orders any text: its point first.

**Cases:**
- A settings card titled `Notifications` carries `Manage your notification settings` → delete the description; it repeats the heading.
- A dashboard panel opens `This panel shows the findings from the latest audit, grouped by area` → delete it; the heading `Findings by area` and the caption (design-standard rule 1) already say it.
- A form opens `Please fill in all the fields below and click Submit` → delete it; the labels and the button carry the task.
- A permissions panel needs a paragraph explaining that inherited roles override local ones → the structure is the problem; show the inherited role beside each person and drop the paragraph.
- A one-field page has the heading `Your details` and the label `Email address` → make the label the heading (`What is your email address?`) and drop the duplicate.

**Accessibility:** [2.4.6 Headings and Labels](https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html) (AA) and [3.3.2 Labels or Instructions](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html) (A) apply ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)), and 3.3.2's intent is "not to clutter the page with unnecessary information" ([Understanding 3.3.2](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html)). A description tied to a control or a dialog is read out in full each time focus arrives, which is why GOV.UK keeps hints to one short sentence ([text input](https://design-system.service.gov.uk/components/text-input/)).

**Build:**
- [required] Headings follow code-standard rule 1, so the outline carries the meaning without the descriptions; a description beside a control follows code-standard rule 15.
- [strong] A dialog's `aria-describedby` points at one short sentence or is left off; the WAI-ARIA Authoring Practices make it optional and advise omitting it when the content holds "lists, tables, or multiple paragraphs" ([APG dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)). Markup: [HTML semantics: disclosure, dialogs and popovers](../../code/html-semantics.md#disclosure-dialogs-and-popovers).

**Check:** *Script* could flag a description whose words are mostly its heading's, ledes opening `This page`, `This section`, `Below`, `Here you can`, filler words (`please note`, `simply`, `just`, `easy`), and descriptions over two sentences under a section heading. *Judgement:* hide every lede and description: can the screen still be used? If so, each one has to earn its way back.

**Sources:** GOV.UK, W3C, Apple, Microsoft, Primer, Atlassian and NN/g agree on restraint; none of them sets a word count for a section description, so the toolkit gives none beyond a "one-line summary" (Learning Equality, one system). PatternFly puts optional context in a popover where GOV.UK uses inline details; both keep what most people need visible, which is the item the toolkit takes. Oracle's guidance that heavy need for help means the interface is too complex was found only through search and not opened, so it is not counted.
- https://www.gov.uk/service-manual/design/writing-for-user-interfaces
- https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html
- https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html
- https://developer.apple.com/design/human-interface-guidelines/writing
- https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice
- https://www.nngroup.com/articles/how-little-do-users-read/
- https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/
- https://atlassian.design/foundations/content/designing-messages/success-messages
- https://primer.style/product/getting-started/foundations/content
- https://shopify.dev/docs/apps/design/content
- https://design-system.service.gov.uk/patterns/question-pages/
- https://design-system.service.gov.uk/components/details/
- https://design-system.service.gov.uk/components/text-input/
- https://design-system.dwp.gov.uk/guidance/hint-text/
- https://www.patternfly.org/components/helper-text/design-guidelines
- https://design-system.learningequality.org/pageheader
- https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/

---

## Button and link labels

**What good looks like**
- [strong] A button is a verb that says what happens, often with its object: `Save preferences`, `Export tokens` (Apple, Primer).
- [strong] A link says where it goes; never "click here" or "here" alone ([Primer](https://primer.style/product/getting-started/foundations/content)).
- [strong] Sentence case, no terminal punctuation, no padding ("Apply", not "Apply now"; [GOV.UK](https://www.gov.uk/service-manual/design/writing-for-user-interfaces)).

**How:** name the outcome, not the mechanism (`Delete file`, not `Confirm`). An adjective and noun is acceptable for a create action (`New issue`). Two buttons side by side differ in their first word. A link's text makes sense out of context: link the noun phrase that names the destination. `Read more` alone fails; `Read more about tokens` passes, or link `tokens`. `Continue` moves through a flow, not `Next` ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)). On a small screen keep the verb and drop the object before truncating.

**Cases:**
- A card list repeats `Learn more` twenty times → link each card's title; twenty identical link names are noise in a links list.
- A form ends with `Submit` → name the outcome: `Send request`, `Create account`.
- An icon-only download button → give it a name (`Download CSV`); implementation is code-standard rule 18.

**Accessibility:** [2.4.4 Link Purpose (In Context)](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html) (A), [2.5.3 Label in Name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) (A) and [4.1.2 Name, Role, Value](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html) (A) apply to every label ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)). Icon-only names are code-standard rule 18; a count beside a label is a description, code-standard rule 15.

**Build:**
- [required] An action is a `button`, a destination an `a href`; the visible text is the accessible name ([HTML semantics: links and buttons](../../code/html-semantics.md#links-and-buttons)).
- [required] An icon-only control is named per code-standard rule 18; a count beside a label is a description per code-standard rule 15.

**Check:** *Script* could flag link text in a banned list (`click here`, `here`, `read more`, `learn more`, `more`), identical link text pointing to different URLs, buttons ending in punctuation, and button labels not starting with a verb or matching adjective-noun. *Judgement:* does the label name what actually happens?

**Sources:** Apple, Primer, GOV.UK and [Fluent](https://fluent2.microsoft.design/content-design) agree.

---

## Error messages

**What good looks like**
- [moderate] Says what happened and how to fix it, in one or two sentences ([GOV.UK error message](https://design-system.service.gov.uk/components/error-message/), [Atlassian](https://atlassian.design/foundations/content/designing-messages/error-messages)).
- [moderate] Sits next to the problem, names the field, blames nobody, apologises for nothing.
- [weak] The person's input is kept, so fixing one field never means retyping the form.

**How:** lead with the fix when it is known: `Enter a date after 1 January 2026`, not `Invalid date`. Avoid GOV.UK's banned words: "forbidden", "illegal", "you forgot", "please", "sorry", "valid", "invalid", "oops" ([GOV.UK error message](https://design-system.service.gov.uk/components/error-message/)). Write subjectless where you can (`Wrong password`, not `You have entered the wrong password`). If the cause is unknown, don't invent one; say what failed and what to try. No stack traces or codes in the sentence; put a reference code after it if support needs one. This section owns error wording; the summary on a form with several errors is [forms: error messages and the error summary](../patterns/forms.md#error-messages-and-the-error-summary), and when to show an error is [interaction: validation timing](interaction.md#error-prevention-and-validation-timing).

**Cases:**
- A required email field shows `Field required` → `Enter an email address` ([Primer](https://primer.style/product/getting-started/foundations/content)).
- A server error returns `Error 500: Internal Server Error` → `Couldn't save your changes. Try again in a few minutes.` with the code after, for support.
- A form clears every field after one fails → keep all input; only the failing field is marked.

**Accessibility:** [3.3.1 Error Identification](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html) (A), [3.3.3 Error Suggestion](https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html) (AA) and [1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) (A) apply to every error message. The error text is tied to its field as a description (code-standard rule 15); a message that appears in a live swap keeps focus (code-standard rule 14).

**Build:**
- [required] The message sits after the field's label, tied as its description (code-standard rule 15), with `aria-invalid="true"` on the field; the form keeps every submitted `value`.
- [required] A message that arrives in a live swap follows code-standard rule 14; the cause it shows follows code-standard rule 61.
- [weak] Markup: [HTML semantics: form errors and validation](../../code/html-semantics.md#form-errors-and-validation).

**Check:** *Script* could flag banned words and "!" in error strings, an invalid field with no associated text, and fields emptied after a failed submit. *Judgement:* does the message name the real cause, and does the fix work?

**Sources:** Atlassian prefers "we" over "you" to avoid blame; GOV.UK strips the pronoun. The toolkit follows GOV.UK: shorter, and it sidesteps the question.

---

## Empty-state and success copy

**What good looks like**
- [strong] An empty state says why it is empty and gives the one action that fills it; success copy confirms what happened in a few words. Both are owned, kinds and copy, by [feedback: empty states](../patterns/feedback.md#empty-states) and [feedback: success confirmation](../patterns/feedback.md#success-confirmation).

**How:** write them with the rest of this file's mechanics (positive titles, past tense with the object, no exclamation marks, nothing crucial in a message that disappears, [Apple](https://developer.apple.com/design/human-interface-guidelines/writing)); take the kind and structure from feedback.

**Cases:**
- A filtered table shows `No data` → `No findings match these filters` with `Clear filters`; the reader needs to know the filters caused it.

**Accessibility:** 4.1.3 Status Messages; see the feedback sections.

**Build:**
- [required] As in [feedback: empty states](../patterns/feedback.md#empty-states): the empty state renders per code-standard rule 12, and success is written to a status region ([accessibility: live regions and status messages](../../code/accessibility.md#live-regions-and-status-messages)).

**Check:** *Script* and *Judgement*: as in [feedback: empty states](../patterns/feedback.md#empty-states).

**Sources:** [Atlassian](https://atlassian.design/foundations/content/designing-messages/empty-state), [Carbon](https://carbondesignsystem.com/patterns/empty-states-pattern/) and Apple agree; the detail is in feedback.

---

## Confirmations and destructive wording

**What good looks like**
- [moderate] Undo first; confirm only the rare, serious or irreversible ([interaction: undo or confirmation](interaction.md#undo-or-confirmation)).
- [weak] Destructive words name the object, the consequence and the count; buttons name the outcome, never Yes/No/OK.

**How:** the confirmation dialog's title, body, buttons and focus are [confirmation dialogs](../components/modal-dialog.md#confirmation-dialogs); a destructive button's label and style are [actions: destructive actions](../patterns/actions.md#destructive-actions). This file's part is the words: `This can't be undone` only when true, and the same verb in the trigger, the dialog and the result.

**Cases:**
- A page says "Delete" on the trigger and "Remove" in the dialog for one action → one verb throughout (*Terminology*).

**Accessibility:** 3.3.4 Error Prevention (Legal, Financial, Data) (AA), as in the dialogs section.

**Build:**
- [weak] The trigger's, the dialog's and the result's verb come from one string, so they cannot drift; the dialog itself is [HTML semantics: disclosure, dialogs and popovers](../../code/html-semantics.md#disclosure-dialogs-and-popovers).

**Check:** *Script* could flag a destructive dialog whose verb differs from its trigger's. *Judgement:* was a confirmation warranted at all, or would undo serve?

**Sources:** NN/g and Apple's [undo guidance](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo) agree: prefer undo.

---

## Labels, hints and placeholder text in forms

**What good looks like**
- [weak] Every field has a visible label above it; a placeholder never stands in for one ([NN/g](https://www.nngroup.com/articles/web-form-design/)).
- [weak] Hint text, between label and field, explains the format or where to find the answer.
- [contested] Required and optional are marked as the layout needs.

**How:** labels are short noun phrases or questions in sentence case, no colon. Hints carry format and examples (`For example, 27 3 2026`); long explanations go in body text above the field, not the hint ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)). Avoid placeholders: they vanish on typing, are often low contrast, and read as pre-filled values. Which fields to mark required or optional is [forms: required and optional fields](../patterns/forms.md#required-and-optional-fields); the words are `(optional)` after the label.

**Cases:**
- A login form with placeholder-only `Email` and `Password` → visible labels above; placeholders removed.
- A date field with no format hint, rejecting "27/3/26" → add a hint with an example, and accept common formats.

**Accessibility:** [3.3.2 Labels or Instructions](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html) (A), [1.3.1](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) and [2.5.3 Label in Name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) apply to every field's label ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)). A hint follows code-standard rule 15. Hint and placeholder text meet the contrast floor (figma-standard rule 32 in the library) and the 12px minimum (figma-standard rule 26).

**Build:**
- [required] Every field has a `label for`; the hint is its description (code-standard rule 15); no `placeholder` stands in for a label.
- [weak] Markup: [HTML semantics: forms markup](../../code/html-semantics.md#forms-markup).

**Check:** *Script* could flag an input with no visible label, a placeholder used as the only label, and a label ending in a colon. *Judgement:* does the hint answer the question people get stuck on?

**Sources:** NN/g says avoid placeholders; the required-and-optional disagreement is settled in [forms](../patterns/forms.md#required-and-optional-fields).

---

## Filter and menu labels and counts

**What good looks like**
- [required] Counts and the "all" option follow design-standard rules 11 and 12.
- [weak] Filter labels are concrete, in the users' words ([NN/g](https://www.nngroup.com/articles/filter-categories-values/)).

**How:** how counts are computed and which control a facet gets are [filtering: counts](../patterns/filtering.md#counts) and [filtering: facet controls](../patterns/filtering.md#facet-controls); this section owns the words. Plural noun in the default: `All components`, `All values`. A row of segmented buttons is design-standard rule 12's exception. Avoid vague dimension names (`Item type`, `Category`); name the thing.

**Cases:**
- Two menus side by side both open on `All (513)` → `All areas (513)` and `All components (513)` (design-standard rule 12).
- A filter labelled `Type` with values `Type A, Type B` → name the dimension and values in the users' terms.

**Accessibility:** [1.3.1](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) and [4.1.2](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html) apply to the option's name and count, met by code-standard rule 15. A result-count change after filtering is a status message ([4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)).

**Build:**
- [required] The option's label and count follow code-standard rule 15.
- [required] The new result count after a filter is written to a status region (code-standard rule 14). Markup: [HTML semantics: search and filter forms](../../code/html-semantics.md#search-and-filter-forms).

**Check:** *Script:* `tools/ui-check/check.mjs`: design-standard rule 12 (first option names what "all" covers); `tools/ui-check/check.mjs`: design-standard rule 5 and design-standard rule 4 for the shape. Could also check every option carries a count and the counts sum to the default's. *Judgement:* do the counts match the list (design-standard rule 11), and is the noun the users' word?

**Sources:** no design system documents "All" options or counts; both rules rest on maintainer runs, with [Smashing](https://www.smashingmagazine.com/2021/07/frustrating-design-patterns-broken-frozen-filters/) supporting counts.

---

## Messages a tool writes about findings

**What good looks like**
A finding's sentence, and where the rule's identifier goes, are design-standard rule 10's.
- [weak] Provenance is one line for the page, never a prefix on every row ([data: provenance and freshness](../patterns/data.md#provenance-and-freshness)).

**How:** template is change, consequence, then audience and timing. Write the consequence for each change type once, by hand, in a table the generator reads; keep the rule id in data, exposed as a filter or link. A verdict (`breaking`, `error`) is no substitute for a consequence. Assemble the sentence whole per type; never concatenate fragments, which cannot be translated or respelt by dialect.

**Cases:**
- `Snapshot of 2026-10-09 (component-removed): breaking for Figma files and code.` → `Removed from the library: placed instances keep rendering and never update again.` then who and when (the worked example behind design-standard rule 10).
- A lint row reads `R-14 fail` → `Focus lands on the page body after a filter changes, so keyboard users lose their place (code-standard 14)`.
- A new change type ships with no consequence string → the generator refuses it; a bare category is the failure design-standard rule 10 names.

**Accessibility:** no criterion; the sentence must make sense read alone in a table row, which serves screen-reader users navigating by cell.

**Build:**
- [weak] The consequence strings are a table in data the generator reads, one whole sentence per change type; the rule id is a data value exposed as a filter or link, never concatenated into the text ([i18n: strings a translator can work with](../../code/i18n.md#strings-a-translator-can-work-with)).

**Check:** *Script:* `tools/figma-audit/test-breaking.mjs` holds the breaking-change writer to design-standard rule 10. Could also refuse a rendered finding containing a kebab-case rule id or starting with a date. *Judgement:* is the consequence true, and is it the one that matters to the reader?

**Sources:** derived by the toolkit from Atlassian (state the problem, the action and what happens if not), GOV.UK (no jargon) and Apple (say how to fix it).

---

## Capitalisation and punctuation

**What good looks like**
- [strong] Sentence case on the web for headings, buttons, labels, menu options and titles ([Microsoft](https://learn.microsoft.com/en-us/style-guide/capitalization), GOV.UK, Primer).
- [moderate] No full stop or colon at the end of headings, labels or buttons.
- [weak] "and" over "&"; no exclamation marks in failures; no all caps for emphasis.

**How:** capitalise the first word and proper nouns only; the glossary supplies the proper nouns. Bullets: a lead-in line, no semicolons at the ends, no full stop after the last when items are fragments (GOV.UK). The serial comma follows the dialect: on in en-US, only where it removes ambiguity in en-GB. Visual uppercase is a style (`text-transform`), never typed capitals, so screen readers don't spell it out.

**Cases:**
- A nav reads `Design Tokens`, `Component Library` → `Design tokens`, `Component library`.
- An en-GB project's generated copy uses serial commas throughout → follow the dialect; don't lint en-GB for it.
- An overline is typed "STATUS" → type "Status", uppercase in CSS.

**Accessibility:** typed all caps can be read letter by letter by some screen readers; that is commentary, no criterion names it.

**Build:**
- [weak] Strings are stored in sentence case; visual uppercase is `text-transform: uppercase` in the stylesheet, never typed capitals in the string source ([i18n: strings a translator can work with](../../code/i18n.md#strings-a-translator-can-work-with)).

**Check:** *Script* could check sentence case on headings, buttons, labels and options given a proper-noun list; no terminal punctuation; no "&"; typed all-caps strings beyond known acronyms. *Judgement:* is a flagged capital a proper noun the list is missing?

**Sources:** Microsoft, GOV.UK and Primer say sentence case; Apple leaves it per element type, and Fluent splits by platform. The toolkit uses sentence case on the web and the platform's convention for native screens.

---

## Numbers, dates, times, units

**What good looks like**
- [moderate] Numerals, an unambiguous month, no ordinals, formatted by locale-aware code in the project's dialect; the full guidance is [data: numbers](../patterns/data.md#numbers) and [data: dates and times](../patterns/data.md#dates-and-times).

**How:** in running copy, follow the data patterns; what is this file's alone is that a unit is spelt out at first mention where readers may not know it, and a cached or exported page prefers the absolute date.

**Cases:**
- An en-US project's caption reads `Updated 9 October 2026` → the formatter keyed by `language` gives `Updated Oct 9, 2026`.

**Accessibility:** units spelt out at first mention help 3.1.3 Unusual Words (AAA); the rest is in the data patterns.

**Build:**
- [weak] Formatted by `Intl.NumberFormat`, `Intl.DateTimeFormat` and `Intl.PluralRules` keyed by the project's `language`, dates in `time datetime` ([i18n: numbers, dates, plurals and lists](../../code/i18n.md#numbers-dates-plurals-and-lists)).

**Check:** *Script* and *Judgement*: as in [data: dates and times](../patterns/data.md#dates-and-times).

**Sources:** GOV.UK and Mailchimp, as linked from the data patterns; the dialect decides where they differ.

---

## Localisation readiness

**What good looks like**
- [strong] Short, literal sentences with articles and "that" kept ([Microsoft](https://learn.microsoft.com/en-us/style-guide/global-communications/writing-tips)).
- [strong] No idioms, no directional words, no strings built from fragments.
- [strong] Dates, numbers and currencies formatted in code.

**How:** write `Access is denied`, not `Access denied`, where a verb clarifies. Avoid `above`, `below`, `left`, `right` in instructions: they break on reflow, mirror in right-to-left and mean nothing to a screen reader ([Fluent](https://fluent2.microsoft.design/content-design)); name the thing instead. Never concatenate a sentence (`"You have " + n + " items"`); use whole messages with placeholders and plural rules. Leave room for labels to grow; test with labels lengthened by W3C's short-string factors ([i18n: text expansion](../../code/i18n.md#text-expansion-and-no-fixed-widths-on-text)). Currency as a three-letter code where amounts cross borders ([Mailchimp](https://styleguide.mailchimp.com/writing-for-translation/)).

**Cases:**
- Help text says `use the button on the right` → `use Export`; on a phone the button is below.
- A count reads `1 findings` → plural rules per message, not string concatenation.
- A label `Kick off the build` → `Start the build`; idioms don't translate.

**Accessibility:** [1.3.3 Sensory Characteristics](https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html) (A) applies to every instruction ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)); `click the button on the right` fails it. Under [3.1.1 Language of Page](https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html) (A) and [3.1.2 Language of Parts](https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts.html) (AA), the declared language matches the project's dialect (`lang="en-GB"` or `lang="en-US"`).

**Build:**
- [required] `lang` on `html` matches the project's `language` ([3.1.1](https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html)), and a passage in another language carries its own ([3.1.2](https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts.html); [i18n: language and direction](../../code/i18n.md#language-and-direction)).
- [moderate] Whole messages with named placeholders and plural rules, never concatenation ([i18n: strings a translator can work with](../../code/i18n.md#strings-a-translator-can-work-with)); no fixed widths on text ([text expansion and no fixed widths on text](../../code/i18n.md#text-expansion-and-no-fixed-widths-on-text)).

**Check:** *Script* could flag directional words in instructions, an idiom list, "e.g."/"i.e.", currency symbols, `lang` absent or not matching the project's `language`, and sentence concatenation in templates. *Judgement:* is a phrase an idiom the list misses?

**Sources:** Microsoft, Mailchimp and Fluent agree. Expansion figures come from W3C, quoting IBM's averages ([i18n: text expansion](../../code/i18n.md#text-expansion-and-no-fixed-widths-on-text)).

---

## Inclusive language

**What good looks like**
- [strong] Gender-neutral terms; singular "they" where you can't write around a pronoun.
- [strong] People-first disability language, no pity words (`suffering from`).
- [strong] Neutral terms over racial or militaristic ones ([Microsoft](https://learn.microsoft.com/en-us/style-guide/bias-free-communication)): "primary/replica" over "master/slave" ([Microsoft](https://learn.microsoft.com/en-us/style-guide/a-z-word-list-term-collections/m/master-slave)), "allow list" and "block list" ([Microsoft](https://learn.microsoft.com/en-us/style-guide/a-z-word-list-term-collections/w/whitelist), [Microsoft](https://learn.microsoft.com/en-us/style-guide/a-z-word-list-term-collections/b/blacklist)).

**How:** run a substitution list over authored and generated text, with an allow-list for quoted identifiers (a branch called `master` in quoted output, a "primary" colour that replaces nothing). Review examples, names and imagery in documentation by hand. Plain language is itself inclusive ([Atlassian](https://atlassian.design/foundations/content/inclusive-writing)).

**Cases:**
- Docs examples all use male names → vary them.
- Copy says `the user, he can…` → `people can…` or `they`.
- A CLI's output in a code sample says `master` → leave the quoted output; describe it neutrally in prose.

**Accessibility:** no criterion; serves design-standard's principle *for everyone, in any context*.

**Build:**
- [weak] No code counterpart beyond one string source a substitution lint can read, with an allow-list for quoted identifiers.

**Check:** *Script* could run Microsoft's substitution table or [alex](https://github.com/get-alex/alex) with an allow-list. *Judgement:* framing, examples and imagery; alex says itself "people are much better at this".

**Sources:** Microsoft, Primer and Atlassian agree.

---

## Abbreviations and acronyms

**What good looks like**
- [contested] Expanded at first use on each page, unless the users know the short form better (CSS, API, WCAG, DTCG).
- [weak] No full stops inside acronyms; no "e.g." or "i.e." (screen readers can read "eg" as "egg"; [GOV.UK](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/style-guides/a-to-z-style-guide/)).
- [weak] The tool's own abbreviations always expanded.

**How:** keep an acronym allow-list in the glossary. Expand `Design Tokens Community Group (DTCG)` only for audiences that don't know it; always expand an internal one. Don't rely on people remembering across pages ([GOV.UK Service Manual](https://www.gov.uk/service-manual/design/writing-for-user-interfaces)). `abbr` with a title is advisory; the expansion belongs in the text. `For example` and `that is` replace `e.g.` and `i.e.`.

**Cases:**
- A dashboard column header `CV` means `component validator` → spell it out, or show the full term on hover and in a legend.
- A docs page uses `e.g.` throughout → `for example`.
- Every mention of "CSS" is expanded → stop; it's the users' word.

**Accessibility:** for [3.1.4 Abbreviations](https://www.w3.org/WAI/WCAG22/Understanding/abbreviations.html) (AAA), first-use expansion is a sufficient technique.

**Build:**
- [weak] The expansion is in the text; `abbr title` is advisory only. The acronym allow-list lives with the glossary the lint reads.

**Check:** *Script* could flag an all-caps token not on the allow-list and not expanded earlier on the page, "e.g."/"i.e.", and full stops inside acronyms. *Judgement:* which acronyms this audience knows.

**Sources:** GOV.UK expands every first use; Mailchimp and Primer skip widely known ones. The toolkit follows Mailchimp and Primer for the audience's own terms and GOV.UK for everything else.

---

## Alt text

**What good looks like**
- [required] Chosen by the image's job ([W3C decision tree](https://www.w3.org/WAI/tutorials/images/decision-tree/)): empty for decoration or when nearby text says the same; the action or destination for an image that is a link or button's only content; a brief meaning for an informative image.
- [moderate] A chart's information is on the page, in a table or text, not in alt.
- [moderate] Concise and consistent ([Atlassian](https://atlassian.design/foundations/content/inclusive-writing)); never `image of`, never a file name.

**How:** decide informative or decorative where the image is placed; only the author knows why it is there. A component preview under a heading naming the component and variant is decorative relative to that text: `alt=""`. A preview that is the only place a state is shown needs alt naming the state. A logo in a link describes the destination ("Home"). In a design, annotate each image as informative or decorative with its text.

**Cases:**
- A gallery of button previews, each captioned `Button, primary, hover` → `alt=""`; the caption already says it.
- A screenshot showing the only example of an error state → `Error state: red border and the message 'Enter an email address' above the field`.
- A bar chart of findings per area → a data table beside it, and short alt naming what it shows.

**Accessibility:** [1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html) (A) applies to every image. Implementation (empty alt for decoration, names for icon-only controls) is code-standard rule 18.

**Build:**
- [required] Decorative images and icon-only controls follow code-standard rule 18; an informative image's alt names its meaning.
- [weak] Markup: [HTML semantics: images and alt](../../code/html-semantics.md#images-and-alt); a chart's data table is [charts in markup](../../code/html-semantics.md#charts-in-markup).

**Check:** *Script* could check every `img` has an `alt` attribute, alt doesn't start with `image of` or `picture of`, isn't a file name, and doesn't repeat adjacent caption text. *Judgement:* is it decorative, and does the description carry the meaning?

**Sources:** W3C and Atlassian agree; the preview rule is commentary.

---

## AI disclosure

**What good looks like**
- [weak] Model-drafted text is marked where it appears, with a consistent label that leads to an explanation on request ([Carbon for AI](https://carbondesignsystem.com/guidelines/carbon-for-ai/)).
- [weak] The label carries review state: `Drafted by AI, not yet reviewed` or `Drafted by AI, reviewed by <name>`.
- [weak] Template-generated text carries no label; over-labelling devalues it.

**How:** record each string's source (template, model, person) and review state in data; render the label from that, never by hand. A review clears the `not yet reviewed` state through a recorded action. A model's judgement shown as a figure (a score, a severity) says so beside the figure.

**Cases:**
- Component descriptions written by a model and published unreviewed → label each `Drafted by AI, not yet reviewed` until reviewed.
- A findings table built by a deterministic script → no label; it is not AI-generated.
- A label that never changes state after review → it has become wallpaper; wire it to the review record.

**Accessibility:** the label is text, not an icon alone; an icon-only marker is named per code-standard rule 18.

**Build:**
- [required] Each string's source and review state is a field in data; the label renders from it, never by hand (code-standard rule 29 puts that logic in the model).
- [required] The label is text; an icon-only marker follows code-standard rule 18.

**Check:** *Script* could check every model-produced string has a provenance flag in data and a visible label, and template strings have none. *Judgement:* was the review substantive?

**Sources:** Carbon is the only system with a published pattern. [EU AI Act Article 50](https://artificialintelligenceact.eu/article/50/) requires disclosure for some systems from 2 August 2026, per the reference site; whether a toolkit's generated text is in scope is a legal question the toolkit does not answer, and the design answer is the same either way.
