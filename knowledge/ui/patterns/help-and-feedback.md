# Help and feedback: asking what people think, and letting them reach a person

How a service asks people what they think of a page or of the service, and how it lets them reach a person when they need help. It serves design-standard's principles *serve a real need* and *people in control, mistakes forgiven*. Help that answers a question inside the product (contextual help, documentation) and its place on every page are [ux: *Help and documentation in the product*](../design/ux.md#help-and-documentation-in-the-product); the page after a completed transaction is [feedback: *Confirmation pages*](feedback.md#confirmation-pages), whose feedback link and contact details are owned here; how a form's fields, errors and submit are built is [`forms.md`](forms.md)'s. Most of what is published here comes from public-service design systems; of the product systems, Cloudscape and Atlassian ship a feedback mechanism, and none read publishes a contact pattern.

## Page feedback: was this page useful

**Use when / don't use**
- [strong] Use a one-question rating at the foot of content pages to find the pages that fail their readers: GOV.UK's publishing components ship one ([GOV.UK feedback component](https://components.publishing.service.gov.uk/component-guide/feedback)), Canada.ca has a page feedback pattern ([Canada.ca page feedback](https://design.canada.ca/common-design-patterns/page-feedback.html)), and Cloudscape a pattern for collecting feedback on the page being viewed ([Cloudscape collect user feedback](https://cloudscape.design/patterns/general/collect-user-feedback/)).
- [weak] Don't add it where nobody will read the answers, or on secure or sensitive pages: Canada.ca avoids it where "there is no plan to monitor comments or take action" (Canada.ca) and "within secure spaces or pages with sensitive subject material" (Canada.ca).
- [weak] Don't use it to rate a generated AI answer: "Don't use to collect generative AI feedback" (Cloudscape).

**How**
- [strong] One closed question with two answers: GOV.UK asks "Is this page useful?" (GOV.UK feedback component) with Yes and No, Canada.ca "Did you find what you were looking for?" (Canada.ca) with Yes and No, Cloudscape "Was this page helpful?" (Cloudscape) with thumbs up and down.
- [strong] Place it after the main content, at the foot of the page: GOV.UK's sits at the bottom of its pages; Canada.ca's "at the bottom of the page before the date modified" (Canada.ca); Cloudscape's "on the side of the page or at the bottom of the page, after users have reviewed the main content" (Cloudscape); VA's feedback button at the bottom of the main content ([VA feedback](https://design.va.gov/patterns/ask-users-for/feedback)).
- [moderate] A negative answer opens one short free-text follow-up; a positive one only thanks: Canada.ca's No asks for more details in a 300-character box while Yes shows a thank-you; Cloudscape opens its follow-up after the vote: "Separate the submission of sentiment data from the submission of the form data" (Cloudscape), so the vote counts even if no comment is sent.
- [strong] Say what not to write and that no reply will come: GOV.UK's problem form warns against personal or financial information; Canada.ca lists the personal details to leave out and says people "will not receive a reply" (Canada.ca); ONS's hint reads "Do not include confidential information, such as your contact details" ([ONS feedback](https://service-manual.ons.gov.uk/design-system/patterns/feedback)).
- [weak] Canada.ca also removes personal information from a comment on submission and first shows the result, "Personal information in your comment has been removed" (Canada.ca), with a choice to go back and edit or submit; no other system read does this.
- [strong] Thank the person in place once the answer is recorded: "Thank you for your feedback" (GOV.UK feedback component; Canada.ca); "Express gratitude to users and confirm that feedback is received" (Cloudscape), with the chosen thumb filled.
- [weak] An expanding follow-up sits beside the content, not under it, so the page does not grow under the reader: Cloudscape puts its expandable and embedded versions at the side "To prevent page height jumping issues" (Cloudscape), and at the foot only in narrow viewports.
- [weak] Canada.ca may add a disclosure, "Need urgent help with a problem? Contact us" (Canada.ca), before the comment box, so people who need an answer find [*Contacting a person*](#contacting-a-person) instead.

**Cases**
- A help article with a five-star rating and three questions → one question, two answers, and a comment box only after No: the page wants a signal, not a survey.
- Thumbs with no change after the click → fill the chosen thumb and show a short thank-you, or the reader clicks again.
- A comment box that invites more detail with no warning → add the hint not to include personal details and that no reply will come.
- Readers use the page comment box to ask for help with their case → link contact before the box, as Canada.ca does, and keep the box for the page.

**Accessibility**
- [required] The thank-you that replaces the buttons without a page load is a status message, 4.1.3 Status Messages ([W3C Understanding 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)).
- [required] Each answer button's name says what it answers, not only Yes (2.4.6 Headings and Labels): GOV.UK's buttons carry visually hidden text, read as "Yes this page is useful" and "No this page is not useful" (GOV.UK feedback component); a thumb drawn as an icon alone is named and its glyph hidden (code-standard rule 18).
- [weak] Focus is not lost when the buttons are replaced: "Ensure that keyboard focus is not lost after feedback has been submitted" (Cloudscape), which moves it to the success message; GOV.UK's component says nothing on focus.

**Build**
- [moderate] A `section` labelled by its `h2` question holding a `form method="post"` with two `button type="submit" name="useful"` (`value="yes"`, `value="no"`), so the answer posts without script (code-standard rule 20): "Users without JavaScript will fall back to a normal form submission" (GOV.UK feedback component).
- [required] With script, the swap keeps the reader's place: the thank-you goes into a `role="status"` element present from load and focus moves to it, never left on a removed button (code-standard rule 14; [accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [moderate] The follow-up is a `textarea` with a visible label, the privacy hint tied by `aria-describedby` (code-standard rule 15) and a `maxlength`: Canada.ca caps it at 300 characters, ONS's service form at 1000.
- [weak] GOV.UK's form carries a hidden anti-spam field, "This field is for robots only. Please leave blank" (GOV.UK feedback component); the toolkit's spam trap is the `honeypot` class code-standard rule 6 keeps, and the post carries its token ([security: *Forms and cross-site request forgery*](../../code/security.md#forms-and-cross-site-request-forgery)).
- [weak] The vote and the comment are two posts, so the vote is recorded on its own (Cloudscape).

**Check**
- *Script* could: submit each answer with script off and assert a thank-you page or region; with script on, assert focus lands on the thank-you and a status region holds it; flag an answer button whose accessible name is a bare Yes or No.
- *Judgement*: will anyone read and act on what this collects?

**Sources.** GOV.UK's publishing component, Canada.ca and Cloudscape as linked agree on one question, two answers, at the foot, and a thank-you; ONS and VA as linked. California's page feedback component turned up in a search; its page did not load, so it is not counted. USWDS's own site asks whether a page was helpful but publishes no pattern for it.

## Service feedback and satisfaction

**Use when / don't use**
- [moderate] Ask for feedback on the service when the person has finished, with a link from the confirmation page: GOV.UK's confirmation page carries a link to the feedback page ([GOV.UK confirmation pages](https://design-system.service.gov.uk/patterns/confirmation-pages/)), and its service manual makes it a must: "You must allow users to tell you what they think of your service once they've finished using it" ([GOV.UK measuring user satisfaction](https://www.gov.uk/service-manual/measuring-success/measuring-user-satisfaction)); NHS's, which follows GOV.UK's pattern and counts with it once, a feedback link, "Tell us about your experience using this service" ([NHS confirmation page](https://service-manual.nhs.uk/design-system/patterns/confirmation-page)); ONS's must "include a call to action and link to the feedback form" ([ONS confirmation page](https://service-manual.ons.gov.uk/design-system/patterns/confirmation-page)), and its user research (2020, no figures published) found users "prefer to give feedback at the end of a questionnaire or survey" ([ONS feedback](https://service-manual.ons.gov.uk/design-system/patterns/feedback)).
- [contested] **Whether a feedback link sits on every page.** "Show the Feedback component on as many pages of your service as you can" ([GOV.UK Feedback component](https://design-system.service.gov.uk/components/feedback/)); "Always provide the ability for users to provide sentiment feedback" ([VA feedback](https://design.va.gov/patterns/ask-users-for/feedback)). Against: "Do not ask users for feedback on every page or in the middle of a transaction or mandatory questionnaire" (ONS feedback). The product decides and records it.
- [strong] Keep feedback apart from asking for help: GOV.UK asks the invitation to explain "the difference between giving feedback and asking for support" (GOV.UK Feedback component); ONS found "users do not expect to use the feedback form to report technical issues" (ONS feedback); Canada.ca puts a contact link before its comment box for urgent help ([Canada.ca page feedback](https://design.canada.ca/common-design-patterns/page-feedback.html)). Help goes to [*Contacting a person*](#contacting-a-person).

**How**
- [moderate] The invitation says why feedback is wanted and what will be done with it: GOV.UK asks it to tell users "why you want feedback" and "what you'll do with their feedback" (GOV.UK Feedback component), and how long it takes; ONS found users do not expect a reply but want to know how their feedback will be used.
- [strong] The form is short, a few questions at most: VA's modal holds three questions; Cloudscape's expandable and embedded versions hold one to three fields and say "Keep the feedback session brief" ([Cloudscape collect user feedback](https://cloudscape.design/patterns/general/collect-user-feedback/)); ONS's is one page with a category and one text box.
- [moderate] A category choice, then one free-text box: ONS offers radios and a textarea, "Enter your feedback" (ONS feedback); Atlassian's shipped feedback collector offers a feedback type ("Ask a question", "Leave a comment", "Report a bug", "Suggest an improvement", "Other") and a description, sent with "Send feedback" ([Atlassian feedback collector strings](https://cdn.jsdelivr.net/npm/@atlaskit/feedback-collector@16.26.1/dist/es2019/messages.js), `@atlaskit/feedback-collector` 16.26.1).
- [weak] Whether to be contacted is the person's choice, and the default is anonymous: Atlassian's collector asks for a tick before "Yes, Atlassian teams can reply to my feedback" (Atlassian feedback collector strings), and otherwise says "This feedback is being submitted anonymously" (Atlassian feedback collector strings).
- [weak] No system publishes a satisfaction question or scale to use: "There is no formal guidance on what questions you must ask" (GOV.UK measuring user satisfaction), and the minimum is "an open-ended question about how to improve the service" (GOV.UK measuring user satisfaction).
- [contested] **Where the form opens.** The call to action's link "should open another page with your feedback form on it" (ONS feedback); GOV.UK's component links to a feedback page. VA's feedback button opens a modal, and Atlassian's collector is a modal dialog.
- [strong] After sending, thank the person and take them back: ONS shows "Thank you for your feedback" and "We are not able to reply to comments, but we appreciate your feedback" (ONS feedback) with a link back to the page they came from; VA shows a thank-you screen, closes with a primary Close and returns focus to the Feedback button; Atlassian shows a flag titled "Thanks!".
- [weak] The thank-you reads as written by a person: ONS's research found the message "must not appear too 'automated'" (ONS feedback).

**Cases**
- A satisfaction pop-up opens over the first question of an application → move the invitation to the confirmation page, where people have finished ([feedback: *Confirmation pages*](feedback.md#confirmation-pages)).
- A feedback form whose replies go nowhere is used to ask for help → say no reply will come, and link contact beside it.
- A ten-question survey linked from every page → a category and one box on its own page; a longer study is research, recruited apart.
- A fixed feedback button in the bottom-right corner of every page → put it at the foot of the main content: VA moved its button there after its sticky side button failed Section 508 checks and screen-magnifier users missed it.

**Accessibility**
- [required] The category is a radio group in a `fieldset` with a `legend`, and every field has a visible label (1.3.1 Info and Relationships, 3.3.2 Labels or Instructions).
- [required] A character count's changes do not interrupt typing (4.1.3 Status Messages); the count is [text area](../components/text-area.md)'s.
- [required] A form opened in a modal returns focus to its trigger when it closes, as VA's does (2.4.3 Focus Order); the dialog's behaviour is [modal dialog: *Focus: in, trapped, returned*](../components/modal-dialog.md#focus-in-trapped-returned).

**Build**
- [moderate] The invitation is a `div` (or `section`) with an `h2`, a paragraph and an `a href` to the feedback page, placed just before the footer: "Place the Feedback component just before the GOV.UK footer component" (GOV.UK Feedback component); ONS's call to action is the heading "What do you think about this service?" and the link "Give feedback" (ONS feedback).
- [required] The form is a POST form with a radio `fieldset` and a labelled `textarea`, its hint tied by `aria-describedby` (code-standard rule 15) and its token sent ([HTML semantics: *Forms markup*](../../code/html-semantics.md#forms-markup); [security: *Forms and cross-site request forgery*](../../code/security.md#forms-and-cross-site-request-forgery)).
- [moderate] The feedback page knows where the person came from, so the thank-you can link back and the team can see where in the service the feedback was given: ONS links back to the launching page; GOV.UK's service manual asks to record where in the service users submit feedback.
- [required] Errors follow [forms: *Error messages and the error summary*](forms.md#error-messages-and-the-error-summary); a feedback form is a form like any other.

**Check**
- *Script* could: assert the confirmation page of each transaction links to a feedback page; assert a feedback form's textarea has a label, a description and a `maxlength`; flag a feedback modal that opens without a person's action.
- *Judgement*: does the invitation say what happens to the feedback, and does it point people who need help somewhere else?

**Sources.** GOV.UK (Design System, where the Feedback component is in trial, and the service manual), NHS, ONS (including its research of September 2020), VA, Canada.ca and Cloudscape as linked, and Atlassian's shipped `@atlaskit/feedback-collector` package, read 2026-12-22; Atlassian's design site has no page for the collector that loaded.

## Contacting a person

**Use when / don't use**
- [moderate] Use wherever people may need help from a person to finish: GOV.UK has a pattern for helping users contact a department or service team ([GOV.UK contact a department or service team](https://design-system.service.gov.uk/patterns/contact-a-department-or-service-team/)); VA puts its Need help block on every form page, introduction pages included ([VA need help](https://design.va.gov/components/form/need-help)).
- [strong] Give contact details at the end of a transaction and where it can stall: GOV.UK's confirmation page carries contact details ([GOV.UK confirmation pages](https://design-system.service.gov.uk/patterns/confirmation-pages/)); VA's confirmation page ends with its Need help block ([VA confirmation page template](https://design.va.gov/templates/forms/confirmation)); Scotland's results page for an incomplete outcome says who to contact for help ([Scottish Government form submission results page](https://designsystem.gov.scot/patterns/form-submission-results-page)).
- [weak] A message form fits a request that can wait: ONS uses its web form when "we can give a specific response time" ([ONS send a web form](https://service-manual.ons.gov.uk/design-system/patterns/send-a-web-form)), and not for urgent problems or those the contact centre must handle.

**How**
- [strong] Each channel under its own label, with what it takes to use it: GOV.UK gives Phone, Email, Webchat, Address and Social media each a heading; Canada.ca labels each number by type, Telephone or TTY ([Canada.ca contact information](https://design.canada.ca/common-design-patterns/contact-information.html)); VA: "Telephone numbers should use the telephone component" (VA need help).
- [moderate] Say when a reply will come: "Tell users when you'll respond to them" (GOV.UK contact), with typical reply times for email and the current wait for webchat; ONS's form states a response time.
- [weak] Phone details carry opening hours with their exceptions, call charges ("Tell users if they might have to pay" (GOV.UK contact)), a textphone number, any other-language line, and the reference number to have at hand: "If you have a unique reference number, have it with you when you call" (GOV.UK contact).
- [moderate] Channels and their words keep one order throughout the service: "Show contact channels in the same order throughout your service" (GOV.UK contact), ordered by "what research shows your users need" (GOV.UK contact); VA's block uses approved content "exactly as written" (VA need help). How help keeps its place across pages is WCAG 3.2.6, in [ux: *Help and documentation in the product*](../design/ux.md#help-and-documentation-in-the-product).
- [contested] **Email address or web form.** GOV.UK gives the email address as a link with the usual reply time; Canada.ca: "the email link must point to a web form rather than presenting a mailto link" (Canada.ca); ONS ships the web form.
- [weak] A message form asks only what the reply needs: ONS asks what the person needs help with (radios), more detail (2000 characters), a name and an email, "We will only use this to send you a reply" (ONS send a web form), lets people paste, and links its privacy notice.
- [moderate] Where the block sits on a form page: at its foot, before the site footer. VA's sits "just before the standard VA footer" (VA need help); GOV.UK puts help at the bottom of a form, folded into a Details component only when there is a lot of contact information: "When there are only 1 or 2 lines, include the contact information within the body of the page" (GOV.UK contact).
- [weak] Canada.ca titles the block Contact us and says "Do not add borders to this block" (Canada.ca); VA titles it Need help.
- [weak] On social media, tell people not to share personal information or details of their case: GOV.UK.

**Cases**
- A contact page that lists only a phone number → add its hours, what the call costs, a textphone, and when other channels reply.
- Contact details in the footer on one page and in the side bar on the next → one place and one order on every page (3.2.6).
- A web form that asks for an address and date of birth to answer a general question → ask for what the reply needs: a topic, the question, a name and an email.
- A contact link that opens a mail client with no address shown → show the address as text, or link a web form.

**Accessibility**
- [required] 3.2.6 Consistent Help (A): contact details repeated across pages sit in the same order relative to the rest ([W3C Understanding 3.2.6](https://www.w3.org/WAI/WCAG22/Understanding/consistent-help.html)).
- [moderate] Give a text channel beside the phone: GOV.UK lists a textphone number, and Canada.ca labels TTY numbers like any other.
- [required] A link's text says where it goes (the office's name, not "here"), 2.4.4 Link Purpose (In Context).

**Build**
- [moderate] An `h2` for the block and an `h3` per channel, each channel's details in a list or paragraphs: GOV.UK's markup (`h2`, then `h3` per channel, `ul` lists); VA's Need help heading is an `h2`.
- [contested] **The `address` element.** HTML defines it as the contact information for its nearest `article` or `body` ancestor ([HTML `address`](https://html.spec.whatwg.org/multipage/sections.html#the-address-element)); GOV.UK's examples write a postal address on separate lines with no `address` element.
- [weak] A phone number is a `tel:` link, so a phone can call it: VA's telephone component.
- [required] A long block folded away is a `details` element, open without script (code-standard rule 1, code-standard rule 20); [HTML semantics: *Disclosure, dialogs and popovers*](../../code/html-semantics.md#disclosure-dialogs-and-popovers).
- [weak] The block is one partial rendered in every template from one source, so its order and words cannot drift between pages: VA ships it as one web component, `va-need-help` (VA need help).
- [required] A message form is a POST form with labelled fields, `type="email"` and `autocomplete="email"` on the email field ([forms: *Input types and autocomplete attributes*](forms.md#input-types-and-autocomplete-attributes)).

**Check**
- *Script* could: assert the contact block sits in the same order relative to the landmarks on every template; flag a `mailto:` link whose text hides the address; assert each phone number has hours beside it.
- *Judgement*: does each channel say when a person will answer?

**Sources.** GOV.UK (tested with 12 participants, as the pattern says), Canada.ca, VA, ONS and Scotland as linked; HTML and W3C for the element and 3.2.6. No product design system read publishes a contact pattern; VA's telephone component was read only by name from its need-help page.
