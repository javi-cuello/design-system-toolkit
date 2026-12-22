# Personal details: creating a profile, and asking for names, addresses, phone numbers, email, dates of birth and card details

What to ask a person about themselves and how to ask it: the profile as a whole (what to collect, why, and letting people change it), then one section per common question. It serves the principles *for everyone, in any context* (names, addresses and numbers come in more shapes than one country's), *honest* (say why each detail is needed) and *people in control* (details can be changed later). No design-standard rule is admitted for personal details yet. Field mechanics are [forms](forms.md)'s and are linked, not repeated: input types and `autocomplete` in [*Input types and autocomplete attributes*](forms.md#input-types-and-autocomplete-attributes), widths in [*Field widths*](forms.md#field-widths), hints in [*Help and hint text*](forms.md#help-and-hint-text), "same as" shortcuts in [*Autofill and redundant entry*](forms.md#autofill-and-redundant-entry). Passwords and account creation are [authentication](authentication.md#passwords-and-creating-an-account)'s; the date input itself is [selection: *Date and time entry*](selection.md#date-and-time-entry).

## Creating a user profile

**Use when / don't use**
- [strong] Ask for a detail only when the service needs it to deliver: USWDS ("Only ask for a name if you need it.", [USWDS name](https://designsystem.digital.gov/patterns/create-a-user-profile/name/)), GOV.UK ("Only ask for people’s names if you need that information to deliver a service.", [GOV.UK names](https://design-system.service.gov.uk/patterns/names/)), NHS ("only ask users for information you really need", [NHS question pages](https://service-manual.nhs.uk/design-system/patterns/question-pages)).
- [weak] Don't make an account at all where the service works without one, and let people use as much as possible before they need one ([GOV.UK create accounts](https://design-system.service.gov.uk/patterns/create-accounts/)).

**How**
- [moderate] **Say why each detail is asked and who will see it**, in the hint: USWDS ("Do provide helper text that explains why you are asking for this data and who it will be shared with.", [USWDS sex](https://designsystem.digital.gov/patterns/create-a-user-profile/sex/)); GOV.UK asks to make clear "why you’re asking the questions, and what you’ll do with the information" ([GOV.UK equality information](https://design-system.service.gov.uk/patterns/equality-information/)).
- [moderate] **Let people change their details later**, their name included: GOV.UK: "you should allow users to update their details, including their name" (GOV.UK names), and its [create a username](https://design-system.service.gov.uk/patterns/create-a-username/) lets people change their email address or username; VA keeps the personal information a form shows prefilled in the profile ([VA update prefilled information](https://design.va.gov/patterns/help-users-to/update-prefilled-information/)).
- [moderate] **Show what is already known** rather than asking again, with an edit link beside it, and say whether a change saves to this form only or to the profile too: VA ("Display an edit link.", [VA prefilled information](https://design.va.gov/patterns/help-users-to/know-when-their-information-is-prefilled)); GOV.UK: "Make sure users do not need to enter the same information more than once when creating an account" (GOV.UK create accounts).
- [moderate] **Don't ask for a title.** GOV.UK ("Avoid asking users for their title.", GOV.UK names), USWDS ("avoid asking for the user’s title", USWDS name), NHS ("Avoid asking users for their title, such as Mr, Miss, Mrs, or Ms.", [NHS sex, gender and sexuality](https://service-manual.nhs.uk/content/inclusive-content/sex-gender-and-sexuality)), in GOV.UK's words, so counted with it once.
- [moderate] If a title is needed, an optional text input, never a select (GOV.UK, USWDS).
- [weak] **How they'd like to be addressed** can be its own optional field: USWDS suggests "a separate field that allows the user to specify how they’d like to be addressed" (USWDS name).
- [contested] **Sex and gender.** GOV.UK's equality questions ask sex, then whether gender matches sex registered at birth, each with "Prefer not to say" (GOV.UK equality information); USWDS asks sex only, Male or Female, and says "Do not include “prefer not to answer.”" (USWDS sex), having removed its pronouns and gender identity guidance in February 2025; VA asks gender identity with "Prefer not to answer" ([VA gender identity](https://design.va.gov/patterns/gender-identity)); NHS says to mention them only where relevant.
- [moderate] Ask sex or gender only when the service needs it, and say why (USWDS, NHS).
- [contested] **A way not to answer** sensitive questions: GOV.UK offers "Prefer not to say" (GOV.UK equality information) and VA "Prefer not to answer" (VA gender identity); USWDS offers it for race and ethnicity and forbids it for sex.
- [weak] **Pronouns**, where asked, are checkboxes (more than one may apply) with a free-text answer: "Provide a way to give an answer not in the list." ([VA pronouns](https://design.va.gov/patterns/pronouns)).
- [weak] **Equality questions are optional and asked apart**: in a one-off service after Check your answers and before confirmation, behind a screen that asks whether the person wants to answer; in a long-lived service, an optional task (GOV.UK equality information).
- [weak] **Contact and language needs**: "Strongly consider allowing users to specify any accessibility or language accommodations they require" ([USWDS contact preferences](https://designsystem.digital.gov/patterns/create-a-user-profile/contact-preferences/)).

**Cases**
- A sign-up asks for title, date of birth and phone number and uses none of them → remove them; each costs the person effort and the service a duty to protect it.
- A profile shows the name from the account but no way to change it → add an edit link; people change names on marriage, divorce or transition (GOV.UK names).
- A gender question is required with two options → decide first whether the service needs it; if it does, say why in the hint and follow the jurisdiction's own guidance, which systems disagree on.
- A form prefills a phone number but a change is silently saved to the profile → say where it is saved before submitting (VA).

**Accessibility**
- [required] 3.3.2 Labels or Instructions (why each detail is asked sits in its hint), 1.3.5 Identify Input Purpose (every field about the person carries its token), 3.3.7 Redundant Entry (what is known is not asked again).

**Build**
- [required] One question or group per `fieldset` with a `legend`; why it is asked is the hint, on `aria-describedby` (code-standard rule 15); the profile saves through a real form (code-standard rule 20).
- [weak] A prefilled detail shown read-only is a description list with an edit link per row, whose name says what it edits, the word Change and the detail's name ([HTML semantics: *Lists, description lists and figures*](../../code/html-semantics.md#lists-description-lists-and-figures)).
- [weak] Optional sensitive questions are radios with the opt-out as the last option, never a pre-selected one ([radio](../components/radio.md)).

**Check**
- *Script:* could list every field whose label names personal data and flag those with no hint, no `autocomplete` token, or a select for title.
- *Judgement:* For each field, what does the service do with the answer, and is that said on the page?

**Sources:** USWDS, GOV.UK, NHS and VA as linked. No system read has a rule on uploading a profile photo or on a profile review screen; Polaris and Primer cover only how an avatar is drawn ([avatar](../components/avatar.md)). Atlassian, Carbon, Spectrum, Material and Fluent had nothing found or were not reached.

## Names

**Use when / don't use**
- [weak] Ask for a name only to deliver the service, and say whether you need the name people use or the one on official documents such as a passport (GOV.UK: "Make it clear whether you need someone’s common name, or their name as it's written on official documents", [GOV.UK names](https://design-system.service.gov.uk/patterns/names/)).

**How**
- [strong] **One full-name field unless the service must use the parts.** GOV.UK: "A single name field can accommodate the broadest range of name types, but means you cannot reliably extract parts of a name." ([GOV.UK names](https://design-system.service.gov.uk/patterns/names/)); W3C: "ask yourself whether you really need to have separate fields for given name and family name" ([W3C personal names](https://www.w3.org/International/questions/qa-personal-names)); USWDS: "consider letting the user enter it into a single `full name` text field." ([USWDS name](https://designsystem.digital.gov/patterns/create-a-user-profile/name/)); GCDS: "in most cases by full name" ([GCDS input](https://design-system.alpha.canada.ca/en/components/input/)). USWDS's own solution line and Carbon's form example still split it.
- [strong] **Given and family name, not first and last**, where users are not all from one culture: GOV.UK ("If users are from outside the UK, use the labels:" Given names, Family name; GOV.UK names), W3C ("try to avoid using the labels ‘first name’ and ‘last name’ in non-localized forms", W3C personal names), USWDS (`given name` and `family name` "becoming the recommended field labels", USWDS name).
- [strong] **Any characters, any length.** GOV.UK: "Support all the characters users may need to enter, including numbers and symbols." (GOV.UK names); USWDS: "Allow users to enter up to 128 characters per field" and support names "as short as a single character" (USWDS name); W3C: "Make input fields long enough to enter long names" (W3C personal names) and allow hyphens and apostrophes.
- [moderate] **Don't change what was typed**: "Do not normalize casing in names." (USWDS; W3C the same).
- [strong] **Only what every name has is required.** Middle names optional ("Make sure middle names are optional, as not everyone has them.", GOV.UK names), no field forced ("Do not require users to enter something in each field.", USWDS name), family name not required ("don't require that people supply a family name.", W3C personal names).
- [moderate] **No maiden name**: USWDS "Do not ask for maiden name." (USWDS name); W3C prefers "Previous name" (W3C personal names).
- [weak] **Use the name correctly afterwards**: "Remember to correctly use people’s names in any resulting correspondence." (GOV.UK).

**Cases**
- `First name` and `Last name` are both required and a person has one name → one `Full name` field, or make the family name optional.
- A name with an apostrophe is refused ("O'Brien") → accept every character; validate length only.
- A name typed in lower case is stored title-cased → keep it as typed.

**Accessibility**
- [required] 1.3.5 Identify Input Purpose: `name`, or `given-name`, `additional-name` and `family-name` on split fields ([WHATWG autofill](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)).

**Build**
- [required] `<input id="name" name="name" autocomplete="name" spellcheck="false">` with `<label for="name">Full name</label>`; split fields take `given-name` and `family-name` (GOV.UK; WCAG 1.3.5). Spellcheck off is [forms](forms.md#input-types-and-autocomplete-attributes)'s.
- [moderate] No `pattern` and no `maxlength` below what the population needs: USWDS's 128 a field is a floor, not a limit to enforce.
- [weak] A title, if it must be asked, is an optional text input, never a `select` (GOV.UK, USWDS).

**Check**
- *Script:* could flag a name field with a `pattern`, a `maxlength` under 128, a required middle or family name, a missing `autocomplete`, or a title `select`.
- *Judgement:* Does the service use the parts of a name, or only print it?

**Sources:** GOV.UK, USWDS, W3C, GCDS and WHATWG as linked; Carbon's split example is in its [forms pattern](https://carbondesignsystem.com/patterns/forms-pattern/).

## Addresses

**Use when / don't use**
- [contested] **Which structure.** GOV.UK offers three, an address lookup, multiple text inputs or a textarea, and a lookup for UK addresses where possible ([GOV.UK addresses](https://design-system.service.gov.uk/patterns/addresses/)); USWDS gives structured fields for US addresses only and says to use something else for international ones ([USWDS address](https://designsystem.digital.gov/patterns/create-a-user-profile/address/)).
- [moderate] **International addresses get a free-form option**: GOV.UK: "Use a textarea to offer users a manual option to enter an address, such as for international addresses" (GOV.UK addresses); USWDS limits its fields to US addresses and "Do not limit addresses to conventionally formatted addresses." (USWDS address)

**How**
- [moderate] **Postcodes in any case, with or without spaces**: GOV.UK ("let people enter their postcodes in upper or lower case and with or without spaces", GOV.UK addresses), Ontario ("with or without spaces and dashes", [Ontario text inputs](https://designsystem.ontario.ca/components/detail/text-inputs.html)).
- [contested] **Input masks.** USWDS: "Consider using an input mask" for a ZIP code (USWDS address); GOV.UK's phone pattern says "Avoid input masking" ([GOV.UK phone numbers](https://design-system.service.gov.uk/patterns/phone-numbers/)).
- [weak] **Only what is needed is required**: "Make it optional for users to enter their county" (GOV.UK).
- [weak] **A lookup always has a manual route**, since "Address lookups generally only work for UK addresses" (GOV.UK).
- [weak] **Separate fields keep focus where the person put it**: "Don't auto-advance focus from one field to the next." (USWDS address); a drawback GOV.UK names is that with separate fields "users cannot easily paste addresses from their clipboards" (GOV.UK addresses).
- [moderate] **Let the browser fill it**: Ontario ("let this happen", Ontario text inputs) and USWDS ("Consider using the autocomplete attribute on address input fields", USWDS address); a second address offers "same as" ([forms: *Autofill and redundant entry*](forms.md#autofill-and-redundant-entry)).

**Cases**
- A form for people anywhere has a required "State" select → a textarea or country-aware fields; a US state list refuses everyone else.
- `sw1a 2aa` is refused → accept it, normalise on the server.
- The lookup finds nothing for a new-build house → a link to enter the address by hand opens the fields.

**Accessibility**
- [required] 1.3.5 Identify Input Purpose: `street-address` on a textarea; `address-line1`, `address-line2`, `address-level2` (town), `address-level1` (state or county), `postal-code` and `country-name` on separate fields ([WHATWG autofill](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)).
- [required] 1.3.1 Info and Relationships: separate fields sit in a `fieldset` whose `legend` names which address it is.

**Build**
- [required] One `fieldset` and `legend` per address; each line its own `label` and token; the postcode field narrower than the street ([forms: *Field widths*](forms.md#field-widths)); WCAG 1.3.5.
- [weak] The textarea form, from GOV.UK:
  ```html
  <label for="address">Address</label>
  <textarea id="address" name="address" rows="4" autocomplete="street-address"></textarea>
  ```
- [required] A lookup is enhancement: the manual fields work with no script, and the lookup fills them (code-standard rule 20).

**Check**
- *Script:* could flag address fields with no token, a postcode with `type="number"` or a `pattern` that refuses spaces, and a required county.
- *Judgement:* Where do this service's users live, and does the structure accept all of them?

**Sources:** GOV.UK, USWDS, Ontario and WHATWG as linked.

## Telephone numbers

**Use when / don't use**
- [moderate] Ask only when you will call or text, and say why and when: GOV.UK: "Tell users why you might contact them and when." ([GOV.UK phone numbers](https://design-system.service.gov.uk/patterns/phone-numbers/)); USWDS the same ([USWDS phone number](https://designsystem.digital.gov/patterns/create-a-user-profile/phone-number/)).

**How**
- [strong] **Any format.** GOV.UK: "Let users enter phone numbers in whatever format is familiar to them." and "Allow for additional spaces, hyphens, dashes and brackets" (GOV.UK phone numbers); USWDS: "Do not require users to enter hyphens or other characters." (USWDS phone number); Ontario: "Let users input information in any format and reformat it as needed for your database on the backend." ([Ontario text inputs](https://designsystem.ontario.ca/components/detail/text-inputs.html)).
- [moderate] **One field**: USWDS "Do not split the phone number into separate fields." (USWDS phone number); Ontario "use one input field, rather than breaking a data element into multiple input fields" (Ontario text inputs).
- [contested] **Masking and reformatting.** GOV.UK: "Avoid input masking" and "Avoid reformatting phone numbers" (GOV.UK phone numbers); USWDS: "Use clear hint text and input masking to ensure proper formatting." for US numbers (USWDS phone number).
- [weak] **Say which kind is needed**: "Use the form label or hint text to tell users if you specifically need a UK, international or mobile phone number." (GOV.UK).
- [weak] **Extensions** get their own optional field ("Consider offering an extension field", USWDS phone number); GOV.UK says more research is needed on international numbers and extensions.
- [weak] **Validate leniently**, with a library that knows most countries' numbers: "Google’s libphonenumber library can validate phone numbers from most countries." (GOV.UK).

**Cases**
- `+44 (0)20 7946 0000` is refused → strip spaces and brackets on the server, then validate.
- A mask forces `___-___-____` on a form open to other countries → drop the mask; the format is not the user's.

**Accessibility**
- [required] 1.3.5 Identify Input Purpose: `tel` for the whole number; `tel-country-code`, `tel-national` and `tel-extension` for parts ([WHATWG autofill](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)).

**Build**
- [contested] **The input.** Ontario and GCDS use `type="tel"` ([GCDS input](https://design-system.alpha.canada.ca/en/components/input/): "To enable the phone keyboard on mobile devices."); USWDS uses `type="text" inputmode="numeric"`; GOV.UK says nothing on type and sets `autocomplete="tel"`.
- [required] The phone field carries `autocomplete="tel"` (WCAG 1.3.5) and the kind of number needed in its hint, tied by `aria-describedby` (code-standard rule 15); its `type` is the contested choice above.
- [weak] No `pattern` stricter than what the server accepts after removing spaces, hyphens and brackets ([forms](forms.md#input-types-and-autocomplete-attributes)).

**Check**
- *Script:* could flag a phone split across several inputs, a `pattern` that refuses spaces or `+`, and a missing `autocomplete`.
- *Judgement:* Will anyone call this number, and does the page say when?

**Sources:** GOV.UK, USWDS, Ontario, GCDS and WHATWG as linked.

## Email addresses

**Use when / don't use**
- [weak] Say what the address will be used for (GOV.UK: "Make it clear what the email address will be used for", [GOV.UK email addresses](https://design-system.service.gov.uk/patterns/email-addresses/)).

**How**
- [strong] **An email input**: GOV.UK ("setting the `type` attribute to `email` so that devices display the correct keyboard", GOV.UK email addresses), Ontario (`type="email"` shows "the normal keyboard plus a “@” and “.com”", [Ontario text inputs](https://designsystem.ontario.ca/components/detail/text-inputs.html)), GCDS (an email input "For email address collection.", [GCDS input](https://design-system.alpha.canada.ca/en/components/input/)), Polaris ([text field](https://raw.githubusercontent.com/Shopify/polaris/main/polaris.shopify.com/content/components/selection-and-input/text-field.mdx)).
- [moderate] **Ask once.** GOV.UK: "Some services ask users to repeat their email address. Only do this if your user research shows it to be effective." (GOV.UK email addresses); USWDS: "Do not require users to re-enter their email address, unless you have a good reason for doing so." ([USWDS email address](https://designsystem.digital.gov/patterns/create-a-user-profile/email-address/)). Confirming it by a link is [authentication](authentication.md#passwords-and-creating-an-account)'s.
- [moderate] **Allow paste**: GOV.UK ("allowing users to paste the email address", GOV.UK email addresses) and USWDS ("Do allow users to paste their email address.", USWDS email address).
- [moderate] **Room for long addresses**: GOV.UK "up to 254 characters" (GOV.UK email addresses), USWDS "up to 256 characters" (USWDS email address); GOV.UK: "make sure you can see at least 30 characters at once." (GOV.UK email addresses)
- [moderate] **Warn on a likely typo, don't block it**: "Warn users if you detect one, but allow them to proceed in case it’s a genuine email address." (GOV.UK; USWDS the same).
- [weak] **No invented limits**: "Do not set arbitrary minimum lengths" and do not restrict top-level domains (USWDS).

**Cases**
- A sign-up has a `Confirm email` field with paste blocked → remove the second field, or at least allow paste; a confirmation link checks the address better.
- an address ending `@gmial.com` → suggest `gmail.com` in a hint and let the person continue.

**Accessibility**
- [required] 1.3.5 Identify Input Purpose: `autocomplete="email"` ([WHATWG autofill](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)).
- [required] 3.3.7 Redundant Entry: a second copy of the address is asked only for a reason the service can state.

**Build**
- [required] `<input id="email" name="email" type="email" autocomplete="email" spellcheck="false">` (GOV.UK; WCAG 1.3.5); `paste` is never cancelled.
- [moderate] Width from the 30 characters to show, the length limit from the 254 or 256 to accept, never less ([forms: *Field widths*](forms.md#field-widths); code-standard rule 57).
- [weak] A typo suggestion is a hint under the field, tied by `aria-describedby`, not an error that blocks submit (code-standard rule 15).

**Check**
- *Script:* could flag an email field without `type="email"` or `autocomplete="email"`, a `maxlength` under 254, a cancelled `paste`, and a second email field.
- *Judgement:* Does research for this service justify asking twice?

**Sources:** GOV.UK, USWDS, Ontario, GCDS, Polaris and WHATWG as linked.

## Dates of birth and other memorable dates

The input (fields, hints, errors, the `bday-*` tokens) is [selection: *Date and time entry*](selection.md#date-and-time-entry)'s; this section adds what systems say about a date of birth and dates people know.

**Use when / don't use**
- [strong] A date the person knows is typed, never picked from a calendar: USWDS ("Do not use a date picker.", [USWDS date of birth](https://designsystem.digital.gov/patterns/create-a-user-profile/date-of-birth/)), GOV.UK ("Never make a calendar control that depends on JavaScript as the only input option.", [GOV.UK dates](https://design-system.service.gov.uk/patterns/dates/)), GCDS ("A date they already know, like their date of birth.", [GCDS date input](https://design-system.alpha.canada.ca/en/components/date-input/)), Carbon's simple date input "such as a date of birth" ([Carbon date picker](https://carbondesignsystem.com/components/date-picker/usage/)).
- [moderate] Say why the date of birth is needed; an age or "over 18" question may do ("Clearly explain the reason for asking for the information", USWDS date of birth).

**How**
- [contested] **Three fields, or one.** Three for day, month and year: GOV.UK, NHS ([NHS date input](https://service-manual.nhs.uk/design-system/components/date-input)), NSW ([NSW date input](https://designsystem.nsw.gov.au/components/date-input/index.html)); USWDS uses three but makes the month a select; the Australian agriculture system uses one "format tolerant Text input" ([AGDS dates and times](https://design-system.agriculture.gov.au/patterns/ask-users-for-dates-and-times)).
- [contested] **Field order.** Day, month, year in GOV.UK and NHS; "according to the regional format familiar to your users" in NSW (NSW date input); year, month, day in GCDS and Ontario ("Follow the ISO 8601 format YYYY-MM-DD", [Ontario dates](https://designsystem.ontario.ca/components/detail/dates.html)).
- [moderate] **No leading zeros required**: USWDS "Do not require leading zeros if possible." (USWDS date of birth); Ontario "Allow users to input single or double digits in the month or day field." (Ontario dates)
- [weak] **A four-digit year**: "require a four-digit year to avoid potential confusion." (NSW date input).
- [moderate] **No auto-advance between fields**: GOV.UK "Never automatically tab users between the fields of the date input" ([GOV.UK date input](https://design-system.service.gov.uk/components/date-input/)); USWDS the same for address fields.
- [moderate] **No separators drawn between fields**: "Do not use visual separators between fields." (USWDS; NSW the same).
- [moderate] **A date copied from a document follows its format** ("make the fields match the format of the original.", GOV.UK dates; Ontario the same).
- [moderate] **An approximate date where people may not know**: GOV.UK ("Allow users to enter an approximate date", GOV.UK dates), GCDS (month and year "For an approximate date.", GCDS date input).

**Cases**
- Day and month refuse "3" and demand "03" → accept one or two digits.
- Focus jumps to Month after two digits in Day and a person correcting Day lands in Month → remove the auto-advance.
- A form for Canadian users shows day, month, year → follow the region's order, labelled by part, so the order cannot be misread.

**Accessibility**
- [required] 1.3.1, 1.3.5 and 3.3.1 for the date input: [selection: *Date and time entry*](selection.md#date-and-time-entry), *Accessibility*.

**Build**
- [required] The markup, `inputmode="numeric"` and the `bday-day`, `bday-month` and `bday-year` tokens: [selection: *Date and time entry*](selection.md#date-and-time-entry), *Build* (WCAG 1.3.5).
- [weak] No script moves focus between the fields, and no `maxlength` shorter than the longest accepted answer (a month name is accepted where the system does; GOV.UK, NSW).

**Check**
- *Script:* could flag a date-of-birth field that opens a calendar, a `pattern` requiring leading zeros, and a script that moves focus on input.
- *Judgement:* Does the service need the date, or only an age?

**Sources:** USWDS, GOV.UK, NHS, NSW, GCDS, Ontario and AGDS as linked; Carbon's line is in its [date picker usage](https://carbondesignsystem.com/components/date-picker/usage/).

## Payment card details

**Use when / don't use**
- [weak] Use a payment provider's hosted page where one fits; build your own form only where none does (GOV.UK: check whether GOV.UK Pay is suitable first, [GOV.UK payment card details](https://design-system.service.gov.uk/patterns/payment-card-details/)). GOV.UK is the only system read with a card pattern.

**How**
- [weak] **One page, in the card's order**: "Present all fields on a single page, in the order in which they appear on a credit or debit card." (GOV.UK).
- [moderate] **The card number in one field, in any format**: GOV.UK ("Allow additional spaces, hyphens and dashes.", GOV.UK payment card details); Ontario: "use a single field for a credit card number, rather than breaking it into four fields" ([Ontario text inputs](https://designsystem.ontario.ca/components/detail/text-inputs.html)); GCDS puts card numbers in a text input "Instead of the number input" ([GCDS input](https://design-system.alpha.canada.ca/en/components/input/)).
- [weak] **Detect the card type, don't ask it**: show the accepted cards' logos, then highlight the one the number belongs to using an Issuer Identification Number lookup; without script, show all the logos (GOV.UK).
- [weak] **The security code's hint follows the card**: an American Express card changes the hint and picture to the front of the card (GOV.UK).
- [weak] **No acronyms**: "Do not use CVV or other acronyms for the card security code." (GOV.UK).
- [weak] **The name on the card is its own answer**: "do not assume that the name on their card will be the same." (GOV.UK).
- [weak] **Expiry as printed on the card**: a date copied from a document matches the document's format; GOV.UK's dates pattern names a credit card as its example ([GOV.UK dates](https://design-system.service.gov.uk/patterns/dates/)).

**Cases**
- The card number is split into four boxes of four → one field; 15- and 19-digit cards do not fit, and paste breaks.
- `4111 1111 1111 1111` is refused for its spaces → strip them on the server.
- The label says "CVV" → `Card security code`, with a hint saying where it is printed.

**Accessibility**
- [required] 1.3.5 Identify Input Purpose: `cc-name`, `cc-number`, `cc-exp` (or `cc-exp-month` and `cc-exp-year`) and `cc-csc` ([WHATWG autofill](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)).
- [required] 3.3.2 Labels or Instructions: the security code's hint says where to find it, in text, not only in a picture.

**Build**
- [required] Text inputs, never `type="number"` ([forms](forms.md#input-types-and-autocomplete-attributes)), each with its token (WCAG 1.3.5):
  ```html
  <input id="cc-number" name="cc-number" inputmode="numeric" autocomplete="cc-number" spellcheck="false">
  <input id="cc-exp" name="cc-exp" autocomplete="cc-exp">
  <input id="cc-name" name="cc-name" autocomplete="cc-name" spellcheck="false">
  <input id="cc-csc" name="cc-csc" inputmode="numeric" autocomplete="cc-csc">
  ```
- [weak] `inputmode="numeric"` on the number and code follows forms' rule for identifiers written in digits; no system read states it for cards.
- [required] The card logos are images with the card's name as their text alternative, and the detected one is said in text, not only by greying the others (WCAG 1.4.1).

**Check**
- *Script:* could flag a card number split across inputs, `type="number"`, a missing `cc-*` token, and a label or hint containing "CVV".
- *Judgement:* Can the service use a provider's hosted page instead?

**Sources:** GOV.UK, Ontario, GCDS and WHATWG as linked. Nothing found in USWDS, NHS, NSW, AGDS or Ontario's patterns for a card form; no source read says how to format an expiry field beyond following the card.
