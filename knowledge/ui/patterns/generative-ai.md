# Generative AI: chat, prompts, streamed responses and their trust signals

How a product puts a language model in front of people: whether to use a chat at all, the conversation and how it is announced, the prompt input, waiting, streaming and stopping, citations, labelling output, feedback and regeneration, errors and disclaimers, actions the assistant takes, and conversation history. The wording of an AI label and its review state is [content: *AI disclosure*](../design/content.md#ai-disclosure); marking machine-judged output in general is [ux: *Trust and provenance*](../design/ux.md#trust-and-provenance); loading in general is [feedback: *Loading*](feedback.md#loading); a model's security (prompt injection, output handling, cost) is [security-server: *Features that call a language model*](../../code/security-server.md#features-that-call-a-language-model); a streamed connection and its abort are [javascript: *Polling and live data*](../../code/javascript.md#polling-and-live-data). This page owns the rest.

A vendor's guidance about its own AI product weighs one level lower here (toolkit-standard §D 21): Fluent 2's Copilot and Responsible AI pages, Primer's Copilot pages and Atlassian's Rovo and agent pages. Microsoft's HAX guidelines and Google's PAIR guidebook are over three years old on a fast-moving subject and also drop. Cloudscape, PatternFly, Carbon, Spectrum and GOV.UK count at full weight.

## Choosing a chat, an inline action or neither

**Use when / don't use**
- [weak] **A chat only when a conversation is the shortest route.** PatternFly: "Do not create a ChatBot simply for the sake of novelty", and not when "A task could be accomplished more efficiently through the UI" ([PatternFly chatbot design guidelines](https://www.patternfly.org/extensions/chatbot/overview/design-guidelines)); Cloudscape's entry points include AI on an existing feature: "Sparkle can be integrated with other icons to indicate that AI enhances an existing, familiar function" ([Cloudscape ingress](https://cloudscape.design/gen-ai/patterns/ingress/)). Atlassian: "Design agents for interaction beyond the chat box" ([Atlassian AMP](https://atlassian.design/amp), vendor's own).
- [weak] **An AI action on a page is a secondary button where the page has a primary.** Cloudscape: "The Highlander rule for a primary button applies; there can be only one per page", so "don't use another primary button for generative AI, instead use the secondary button with generative AI affordance" ([Cloudscape ingress](https://cloudscape.design/gen-ai/patterns/ingress/)). Ranking is [button: *Button hierarchy*](../components/button.md#button-hierarchy).

**What good looks like**
- [weak] **The chat lives in one dependable place.** PatternFly: "Your users will expect your ChatBot to be in a reliable, permanent location" (PatternFly chatbot design guidelines), in one of overlay, docked, embedded, full screen or drawer.
- [weak] **One message alignment per conversation, chosen by the surface.** Cloudscape: "Choose alignment based on the surface that the conversation lives on, not on preference" and "Use one alignment throughout a conversation" ([Cloudscape generative AI chat](https://cloudscape.design/gen-ai/patterns/generative-ai-chat/)).
- [moderate] **The composer stays put; only the messages scroll.** Cloudscape: "Keep the composer pinned and let only the message log scroll so the input is always reachable" (Cloudscape generative AI chat); PatternFly's footer is "A persistent region at the bottom" (PatternFly chatbot design guidelines) holding the message bar.
- [strong] **People always know they are talking to software, and who wrote each message.** GOV.UK: users must "understand that the answers they receive do not come from a human and might not be accurate" ([GOV.UK using AI in services](https://www.gov.uk/service-manual/technology/using-artificial-intelligence-ai-in-services)); Cloudscape: "Don't rely on alignment alone to show who wrote a message. Pair every bubble with an avatar or visible label" ([Cloudscape chat bubble](https://cloudscape.design/components/chat-bubble/?tabId=usage)); PatternFly marks bot messages with an "AI" label, a name and an avatar. Primer and Atlassian say the same of their own assistants.
- [moderate] **A route to a person.** PatternFly: "you must provide them with a method to contact human support" (PatternFly chatbot design guidelines); GOV.UK: users must "know how to contact a human being" (GOV.UK using AI in services).
- [moderate] **A few starter prompts, gone once the conversation starts.** PatternFly: "present no more than 3 prompts at a time" (PatternFly chatbot design guidelines); Cloudscape: "Don't display more than five support prompts at a time" and "Hide previous support prompts once a message is sent" ([Cloudscape support prompt group](https://cloudscape.design/components/support-prompt-group/?tabId=usage)).

**Cases**
- A settings page gains a chat for `change my time zone` → no chat; the setting itself, searchable (PatternFly: when the UI is quicker).
- A page whose primary action is Save also has a primary sparkle `Summarise` button → make the AI button secondary (Cloudscape).
- User and assistant bubbles in a narrow side panel told apart only by alignment → one alignment, a name or avatar on each (Cloudscape).

**Accessibility**
- [required] [2.4.1 Bypass Blocks](https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html): a chat that sits beside the page is reachable without tabbing through it, and the page without tabbing through the chat; PatternFly recommends a "Skip to chatbot" button ([PatternFly chatbot UI](https://www.patternfly.org/extensions/chatbot/ui)).
- [required] [1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html): author is a name or label, not only a bubble colour or side.

**Build**
- [moderate] *Elements:* the chat is a named region: Cloudscape wraps the element holding its chat bubbles in `role="region"` with `aria-label="Chat"`; PatternFly renders the whole chat as a `section` named "Chatbot" ([PatternFly Chatbot source](https://github.com/patternfly/chatbot/blob/main/packages/module/src/Chatbot/Chatbot.tsx)).
- [weak] *Opening and closing:* the toggle is a `button` with `aria-expanded`; PatternFly recommends "putting focus on the toggle if the ChatBot is closed, and the ChatBot when it is open" (PatternFly chatbot UI). An unread reply while closed is a notification badge on the toggle (PatternFly design guidelines).
- [required] *Keyboard:* the toggle, the composer and every message action are in reading order (code-standard rule 2); a skip link follows [navigation: *Skip links*](navigation.md#skip-links).

**Check**
- *Script* could: assert the chat region has an accessible name, every message shows an author name or label, and starter prompts are gone after the first sent message.
- *Judgement:* would the task be quicker through the interface the product already has?

**Sources.** PatternFly, Cloudscape and GOV.UK as linked; Spectrum's AI button guidance (one AI button per view) is in an open pull request to Spectrum Web Components ([#7018](https://github.com/adobe/spectrum-web-components/pull/7018), read 2026-12-22), not on a shipped page, so it is not counted; Atlassian and Primer as vendors' own. Material 3's site could not be read as text and its sitemap lists no AI component, which is not proof of absence. Polaris publishes no AI or chat guidance.

## Messages and how they are announced

**What good looks like**
- [moderate] **Each message names its author and time for a screen reader.** Cloudscape: "Provide a unique ariaLabel for each chat bubble … For example, use a timestamp, Jane Doe at 2:30:25 pm" ([Cloudscape chat bubble](https://cloudscape.design/components/chat-bubble/?tabId=usage)); PatternFly names each message's `section` from its role and date ([PatternFly Message source](https://github.com/patternfly/chatbot/blob/main/packages/module/src/Message/Message.tsx)).
- [moderate] **A new message is announced once, politely.** Cloudscape: "Ensure any new message is announced using visually hidden LiveRegion component" ([Cloudscape generative AI chat](https://cloudscape.design/gen-ai/patterns/generative-ai-chat/)); PatternFly: "set the `announcement` prop on `<MessageBox>` whenever you display a new message" ([PatternFly chatbot UI](https://www.patternfly.org/extensions/chatbot/ui)).
- [moderate] **The view does not jump while the person reads.** Cloudscape: "don't auto-scroll the user to the new message when the user is interacting with (scrolling, reading, copying) older messages" (Cloudscape generative AI chat); PatternFly pauses auto-scroll when the person scrolls and shows a jump-to-bottom button ([PatternFly MessageBox source](https://github.com/patternfly/chatbot/blob/main/packages/module/src/MessageBox/MessageBox.tsx)).

**How**
- [weak] Several bubbles in a row from one author show one avatar, on the first (Cloudscape generative AI chat).
- [weak] Responses are called responses, not answers (Cloudscape generative AI chat); the voice is [content: *Voice and tone*](../design/content.md#voice-and-tone).

**Cases**
- The whole message list is `aria-live` and the reader hears every streamed word → one hidden polite region that receives the finished response (Cloudscape, PatternFly).
- A reply arrives while the person is copying from an earlier one and the list scrolls away → hold the scroll; offer a jump-to-latest button.

**Accessibility**
- [required] [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html): a new response is announced without moving focus ([accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).
- [required] [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) where auto-updating content scrolls the view.

**Build**
- [contested] *The list's role.* WAI-ARIA names `log` for "chat logs, messaging history", with an implicit polite `aria-live` ([WAI-ARIA 1.2 log](https://www.w3.org/TR/wai-aria-1.2/#log)); neither Cloudscape nor PatternFly uses it: both make the list a named `role="region"` and announce through a separate hidden polite live region, Cloudscape's with `aria-atomic="true"` ([Cloudscape live region source](https://github.com/cloudscape-design/components/blob/main/src/live-region/controller.ts)). Fluent's Copilot chat uses `role="feed"` with each message an `article` ([`@fluentui-copilot/react-copilot-chat`](https://www.npmjs.com/package/@fluentui-copilot/react-copilot-chat), vendor's own). Whichever is chosen, streamed tokens are not read one by one.
  ```html
  <section aria-label="Assistant">
    <div role="region" aria-label="Messages" tabindex="0">
      <article aria-label="You at 14:02">…</article>
      <article aria-label="Assistant at 14:02" data-state="complete">…</article>
    </div>
    <p class="visually-hidden" aria-live="polite" data-announce></p>  <!-- in the page from load; receives the finished response -->
    <form>…the composer…</form>
  </section>
  ```
- [moderate] *Each message* is a group or section with its author and time as its name (Cloudscape `role="group"`, PatternFly `section`), its state an attribute (`data-state="streaming|complete|stopped|error"`), never a class per state.
- [weak] *Focus:* a scrollable list is focusable so the keyboard can scroll it (PatternFly's `tabIndex={0}`); re-rendering keeps focus and scroll ([javascript: *Re-rendering without losing focus or scroll*](../../code/javascript.md#re-rendering-without-losing-focus-or-scroll)).

**Check**
- *Script* could: with a screen-reader event log, send a prompt and count announcements (one per response); assert scroll position holds when a response arrives while the list is scrolled up.
- *Judgement:* with a screen reader on, is a long response heard once, at the right time?

**Sources.** Cloudscape and PatternFly guidance and source, WAI-ARIA 1.2 and Fluent's Copilot package as linked. That neither shipped system uses `log` is the reason for *contested*; no source tests the difference with screen-reader users.

## The prompt input

**What good looks like**
- [strong] **Enter sends, Shift+Enter adds a line, and Enter during IME composition does neither.** Cloudscape: "Users can press the Enter key to trigger the action. Users can press the Shift + Enter keys to move to a new line" ([Cloudscape prompt input](https://cloudscape.design/components/prompt-input/?tabId=usage)), and its source skips `isComposing` ([Cloudscape prompt input source](https://github.com/cloudscape-design/components/blob/main/src/prompt-input/internal.tsx)); PatternFly's message bar does the same, guarding composition ([PatternFly MessageBar source](https://github.com/patternfly/chatbot/blob/main/packages/module/src/MessageBar/MessageBar.tsx)); Carbon's chat sends on Enter too ([Carbon AI Chat source](https://github.com/carbon-design-system/carbon-ai-chat)).
- [moderate] **It grows with the text to a limit, then scrolls.** Cloudscape: "one row as the minimum and three rows as the maximum" by default (Cloudscape prompt input); PatternFly's message bar is an auto-growing text area. Sizing is [text area: *Height and resizing*](../components/text-area.md#height-and-resizing).
- [weak] **What persists is not in the placeholder.** Cloudscape: "The placeholder disappears when the user has typed … For important information that you want to persist on the page, use constraint text instead" (Cloudscape prompt input); Primer: "Don't use placeholders as an input label" ([Primer Copilot accessibility practices](https://primer.style/accessibility/patterns/copilot-accessibility-practices), vendor's own). Placeholders are [content: *Labels, hints and placeholder text in forms*](../design/content.md#labels-hints-and-placeholder-text-in-forms).

**How**
- [weak] The placeholder says what to do and how far the assistant reaches: Cloudscape's "Ask a question" (Cloudscape prompt input), without terminal punctuation; Fluent: "Define the scope of the AI's reasoning capabilities through prompt bar placeholder text or explainer text in the welcome card" ([Fluent responsible AI](https://fluent2.microsoft.design/responsible-AI/), vendor's own).
- [weak] Frequent extras (attach a file) are buttons beside the input, not hidden in a shortcuts menu (Cloudscape generative AI chat); when every attachment is removed, focus returns to the input (Cloudscape prompt input).
- [weak] A prompt input is not a form field: Cloudscape: "Don't use prompt input with an action button as a replacement for input or text area in a form." (Cloudscape prompt input)
- [weak] An editable starter prompt fills the input and waits; a fixed one sends at once ([Cloudscape support prompts](https://cloudscape.design/gen-ai/patterns/support-prompts/)).

**Cases**
- Japanese input sends half a word on Enter → ignore Enter while composing (Cloudscape, PatternFly).
- `Do not include personal information` is the placeholder → it vanishes on the first keystroke; move it to text under the input.

**Accessibility**
- [required] [4.1.2 Name, Role, Value](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html) and [3.3.2 Labels or Instructions](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html): the input has a name, and the icon-only send button is named "Send" (code-standard rule 18).

**Build**
- [moderate] *Elements:* a `form` with a `textarea` and a submit `button`; Cloudscape's prompt input pairs a text area with an action button, PatternFly renders a text area named from its placeholder, "Send a message..." (PatternFly MessageBar source). A visible label or the send button's name labels it (Cloudscape: "The action button serves as the label", Cloudscape prompt input).
  ```html
  <form data-composer>
    <label class="visually-hidden" for="prompt">Message the assistant</label>
    <textarea id="prompt" rows="1" aria-describedby="prompt-note"></textarea>
    <button type="submit" aria-label="Send">…icon…</button>
    <p id="prompt-note">Responses can be wrong. Don't include personal information.</p>
  </form>
  ```
- [strong] *Keyboard:* on `keydown`, Enter without Shift and with `event.isComposing` false submits and prevents the newline (Cloudscape, PatternFly, Carbon above).

**Check**
- *Script* could: press Enter, Shift+Enter and Enter during a composition event and assert send, newline and nothing; assert the input and the send button have accessible names.
- *Judgement:* does the placeholder tell a first-time reader what the assistant can do?

**Sources.** Cloudscape, PatternFly and Carbon guidance and source; Fluent and Primer as vendors' own. PatternFly names its text area from the placeholder, which Primer and Cloudscape advise against for anything that must persist.

## Waiting, streaming and stopping

**What good looks like**
- [strong] **The wait is said in words, not only shown.** Cloudscape: "Pair loading indicators with visible loading text", in the form "Generating a response" ([Cloudscape loading states](https://cloudscape.design/gen-ai/patterns/generative-ai-loading-states/)); PatternFly's loading dots carry "Loading message" for screen readers ([PatternFly Message source](https://github.com/patternfly/chatbot/blob/main/packages/module/src/Message/Message.tsx)); Carbon's chat says "{assistantName} is thinking" ([Carbon AI Chat strings](https://github.com/carbon-design-system/carbon-ai-chat/blob/main/packages/ai-chat/src/languages/en.json)). Fluent: "describes what the AI is doing — not anthropomorphized filler text" ([Fluent responsible AI](https://fluent2.microsoft.design/responsible-AI/), vendor's own).
- [strong] **While a response is generating, Send becomes Stop, and stopping is immediate.** Cloudscape: "the send button changes to a stop button" and "Don't add additional friction to stopping generating responses" ([Cloudscape response regeneration](https://cloudscape.design/gen-ai/patterns/response-regeneration/)); PatternFly: "a stop button will be displayed as the only action in the message bar" ([PatternFly chatbot design guidelines](https://www.patternfly.org/extensions/chatbot/overview/design-guidelines)); Carbon's stop button replaces the send button ([Carbon AI Chat source](https://github.com/carbon-design-system/carbon-ai-chat)).
- [moderate] **A stopped response keeps what arrived and says it stopped.** PatternFly: stop "will halt the bot's message where it's at" (PatternFly chatbot design guidelines); Carbon's chat marks it "Response stopped" (Carbon AI Chat strings); Cloudscape lets people regenerate "after stopping" (Cloudscape response regeneration).
- [moderate] **Reasoning is collapsed by default and opens on request.** Cloudscape: "Collapsed by default is recommended for chat interfaces where the response is the primary content" ([Cloudscape thinking](https://cloudscape.design/gen-ai/patterns/thinking/)); PatternFly shows deep thinking as "a customizable, expandable card" ([PatternFly messages](https://www.patternfly.org/extensions/chatbot/messages)); Carbon's chat toggles "Show reasoning" and "Hide reasoning" (Carbon AI Chat strings).
- [weak] **No message actions while a response loads.** PatternFly renders actions only when not loading (PatternFly Message source).

**How**
- [contested] **When the indicator appears.** Fluent: "In AI chat scenarios, response indicators should appear immediately" ([Fluent wait UX](https://fluent2.microsoft.design/wait-ux/), vendor's own); Cloudscape: "Avoid displaying a loading state for under one second" (Cloudscape loading states), and with a fast model start streaming directly. The general thresholds are [interaction: *Response times and perceived performance*](../design/interaction.md#response-times-and-perceived-performance).
- [contested] **Enter while streaming.** PatternFly's message bar ignores Enter while Stop shows; Carbon's still sends on Enter (Carbon AI Chat source).
- [weak] Stream text and inline code only; a table or a code block shows a loading bar in its place until complete (Cloudscape loading states).
- [weak] Thinking shows its duration only when done (`Thought for 14s`), and a skip option only when a useful answer is possible without it (Cloudscape thinking).
- [weak] A guardrail that trips mid-stream replaces the partial text with a refusal rather than deleting it ([PatternFly conversation design](https://www.patternfly.org/ai/guidelines/conversation-design)).
- [weak] Carbon can show Stop before the first chunk arrives, so a request can be cancelled before anything streams (Carbon AI Chat source).

**Cases**
- Three bouncing dots for 20 seconds and nothing else → a line of text (`Searching 3 documents`, `Generating a response`) beside the indicator (Cloudscape, Fluent).
- A Stop button that opens `Are you sure?` → stop at once; the partial response stays and can be regenerated (Cloudscape).
- Copy and thumbs appear under a half-streamed answer → show them when the response completes (Cloudscape, PatternFly).

**Accessibility**
- [required] [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html): the waiting text goes through a live region; Primer's assistant repeats "loading" every five seconds ([Primer Copilot accessibility practices](https://primer.style/accessibility/patterns/copilot-accessibility-practices), vendor's own).
- [required] [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html): an indicator that moves for more than five seconds beside other content has a way to pause, stop or hide it, unless the movement is essential; PatternFly: "Don't allow animations to play before the user interacts with them, or allow animations to loop endlessly" ([PatternFly animation](https://www.patternfly.org/ai/guidelines/animation)). Reduced motion is [feedback: *Loading*](feedback.md#loading).
- [required] Stop and regenerate have names (code-standard rule 18); Primer lists "regenerate, stop generation" (Primer Copilot accessibility practices) among the controls that need them.

**Build**
- [strong] *Stop:* the submit button swaps to a `button` named "Stop" (Carbon: "Stop response", Carbon AI Chat strings) while the message's `data-state` is `streaming`, and calls `abort()` on the request's `AbortController` (PatternFly: "You can use this callback to trigger an AbortController", [PatternFly chatbot UI](https://www.patternfly.org/extensions/chatbot/ui)); the stream itself is [javascript: *Polling and live data*](../../code/javascript.md#polling-and-live-data).
- [contested] *`aria-busy` on the streaming message.* WAI-ARIA lets assistive technology hold changes while `aria-busy="true"` and read them "as a single, atomic update" when it clears ([WAI-ARIA 1.2 aria-busy](https://www.w3.org/TR/wai-aria-1.2/#aria-busy)); Fluent's Copilot message sets it while streaming (vendor's own); Cloudscape and PatternFly announce through their separate live region instead, and their component sources carry no `aria-busy` (cloudscape-design/components, cloudscape-design/chat-components and patternfly/chatbot, searched 2026-12-23).
- [weak] *Reasoning:* a disclosure (`details` and `summary`, or a `button` with `aria-expanded`), collapsed by default ([disclosure: *Show more and truncation*](disclosure.md#show-more-and-truncation)).

**Check**
- *Script* could: send a prompt and assert the send button's name becomes "Stop" and back; press Stop and assert the request is aborted and the partial text remains with a stopped state; assert no message actions render while `data-state="streaming"`.
- *Judgement:* does the waiting text say what the assistant is actually doing?

**Sources.** Cloudscape, PatternFly and Carbon guidance and source; Fluent and Primer as vendors' own; WAI-ARIA 1.2. The two contested items split the full-weight systems themselves.

## Sources and citations

**What good looks like**
- [strong] **A response built from documents shows its sources so people can check them.** Cloudscape: "List the sources of content, or cite the sources inline … This enhances credibility and allows users to verify the information" ([Cloudscape generative AI chat](https://cloudscape.design/gen-ai/patterns/generative-ai-chat/)); PatternFly passes sources to each message as source cards ([PatternFly messages](https://www.patternfly.org/extensions/chatbot/messages)); Carbon's chat lists them under "Sources" ([Carbon AI Chat strings](https://github.com/carbon-design-system/carbon-ai-chat/blob/main/packages/ai-chat/src/languages/en.json)).
- [moderate] **Each source shows a title, a short description and, where known, a date.** Cloudscape: "add the title of source, description, and date of publish" (Cloudscape generative AI chat); PatternFly: "limiting the title to 1 line and the body to 2 lines" (PatternFly messages), with an external-link icon when it opens outside the chat.

**How**
- [weak] Inline markers are numbered in reading order, [1], [2], each opening the source's title in a popover; the full list sits in an expandable "Sources" section under the response (Cloudscape generative AI chat). PatternFly instead pages through source cards, hiding pagination for a single source.
- [weak] Text quoted from a cited source needs no confidence signal: "users can check the source" ([Cloudscape confidence signal](https://cloudscape.design/gen-ai/patterns/confidence-signal/)).

**Cases**
- An answer about a policy with no sources shown → list the documents it drew on, with their dates (Cloudscape, PatternFly).
- A source link silently leaves the product → mark it external (PatternFly).

**Accessibility**
- [required] [2.4.4 Link Purpose (In Context)](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html): a marker "[1]" has a name that says which source it is; [1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) for the sources list.

**Build**
- [moderate] *Elements:* an inline marker is a `button` opening a [popover](../components/popover.md) with the source's title and a dismiss control (Cloudscape), named for its source (`Source 1: Leave policy`). The list is a disclosure holding an ordered list of links (Cloudscape's "Sources" expandable section, PatternFly's cards).
  ```html
  <p>Annual leave carries over up to five days<button type="button" popovertarget="src-1" aria-label="Source 1: Leave policy">[1]</button>.</p>
  <details><summary>Sources</summary><ol><li><a href="…">Leave policy</a>, updated 3 March</li></ol></details>
  ```

**Check**
- *Script* could: assert each citation marker has an accessible name naming its source and that its number matches the list's order.
- *Judgement:* does the source actually support the sentence it is attached to?

**Sources.** Cloudscape, PatternFly and Carbon as linked. Google's PAIR guidebook also ties explanation to data sources ([PAIR explainability](https://pair.withgoogle.com/chapter/explainability-trust/)), over three years old.

## Labelling AI output

The label's wording and review state are [content: *AI disclosure*](../design/content.md#ai-disclosure); this section is where it goes and how it is built.

**What good looks like**
- [strong] **AI output carries a text label with an icon, next to the output.** Cloudscape: "Generated by AI", "in close proximity to the output" ([Cloudscape output label](https://cloudscape.design/gen-ai/patterns/generative-ai-output-label/)); PatternFly: "AI-generated content ... must include a label and icon" ([PatternFly transparency notices](https://www.patternfly.org/ai/guidelines/transparency-notices)) and an "AI" label on every assistant message; Carbon: "Use the AI label and styling to mark any instances of AI usage" ([Carbon for AI](https://carbondesignsystem.com/guidelines/carbon-for-ai/)).
- [moderate] **One label per group, not per item.** Cloudscape: "if there is a list of outputs and all are produced by generative AI, place the label close to the header of the group" (Cloudscape output label); PatternFly: "Don't label AI-generated images or ads individually" (PatternFly transparency notices).
- [moderate] **The AI mark means AI and nothing else.** Cloudscape: "Sparkle icon should not be used in any other labels other than generative AI output" (Cloudscape output label); Carbon: "Don't use the Carbon for AI styling as decoration" (Carbon for AI); Atlassian: "Don't use the generative border as decoration" ([Atlassian generative border](https://atlassian.design/rovo-ui/generative-border), vendor's own).
- [moderate] **The label leads to an explanation.** Carbon: "Use the AI label as the path to explainability" (Carbon for AI), opening a popover of overview, supporting details, and artifacts and resources ([Carbon AI label](https://carbondesignsystem.com/components/ai-label/usage/)); PatternFly's footnote opens a popover and its notices sit under an "i" icon.

**How**
- [weak] The label is not an action: Carbon: it "should not be used with buttons or other call-to-actions to trigger an AI action" (Carbon AI label), and it "should never be disabled" (Carbon AI label).
- [weak] AI-filled content the person edits can go back to the AI version: Carbon: "a revert to AI button" (Carbon for AI).
- [weak] A confidence signal has no "high" level and appears only after generation: "There's no high level. When the evidence confirms a response, show no signal" ([Cloudscape confidence signal](https://cloudscape.design/gen-ai/patterns/confidence-signal/)).

**Cases**
- Each of twenty AI-written product descriptions in a table has its own sparkle badge → one label at the column or table header (Cloudscape, PatternFly).
- A sparkle on a "Premium" upsell → remove it; the mark is for AI output only (Cloudscape).

**Accessibility**
- [required] [1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html): the label is text, or an icon with a name (code-standard rule 18).

**Build**
- [moderate] *Elements:* the label is a short text with an `aria-hidden` icon, in the output's header; when it explains, it is a `button` opening a [popover](../components/popover.md) (Carbon AI label, PatternFly footnote).
- [required] *State as data:* whether a string is model-made is a field the label renders from, as [content: *AI disclosure*](../design/content.md#ai-disclosure) says (code-standard rule 29).

**Check**
- *Script* could: assert every element flagged model-made in data renders a label in its group, and that the AI icon appears nowhere else.
- *Judgement:* would a reader know which parts a person checked?

**Sources.** Cloudscape, PatternFly and Carbon as linked; Atlassian as vendor's own. With Cloudscape and PatternFly, the label itself now has three systems; [content: *AI disclosure*](../design/content.md#ai-disclosure) cites Carbon alone.

## Feedback, copy and regenerate

**What good looks like**
- [strong] **Each finished response carries visible actions: copy and rate.** Cloudscape: "Ensure the inline action button groups are always visible without requiring additional interaction, such as hover" ([Cloudscape generative AI chat](https://cloudscape.design/gen-ai/patterns/generative-ai-chat/)); PatternFly's default response actions are good, bad, copy, download and listen; Carbon's chat has "I like this response" and "I dislike this response" ([Carbon AI Chat strings](https://github.com/carbon-design-system/carbon-ai-chat/blob/main/packages/ai-chat/src/languages/en.json)).
- [moderate] **A rating confirms it was recorded.** Cloudscape's states end in "Feedback submitted" (Cloudscape generative AI chat); PatternFly: "Even if you don't use a feedback form, you should still display the thank-you card, so that users can be confident their rating went through" ([PatternFly chatbot design guidelines](https://www.patternfly.org/extensions/chatbot/overview/design-guidelines)).
- [strong] **A negative rating may open a short, optional form of fixed reasons.** Cloudscape: "Tell us more - optional" (Cloudscape generative AI chat) with Harmful, Incomplete, Inaccurate, Other, and "Enable users to dismiss the additional feedback dialog" (Cloudscape generative AI chat); PatternFly: a form of quick responses and an optional text area; Carbon: "Why did you choose this rating?" (Carbon AI Chat strings). Fluent's categories are similar ([Fluent AI harm](https://fluent2.microsoft.design/ai-harm/), vendor's own).

**How**
- [weak] Regenerate "replays the exact same input" ([Cloudscape response regeneration](https://cloudscape.design/gen-ai/patterns/response-regeneration/)), is offered after a stop and after completion, and removes the messages that came after the regenerated one.
- [weak] At most five actions visible; the rest in an overflow menu (Cloudscape generative AI chat).
- [weak] Say what feedback sends: Fluent (vendor's own): "Vague language like 'Help us improve' obscures what users are consenting to share" (Fluent AI harm); PAIR: "Don't implicitly collect data without telling people" ([PAIR feedback and controls](https://pair.withgoogle.com/chapter/feedback-controls/), over three years old).
- [weak] Feedback controls are for AI output only: Cloudscape: "Don't use feedback on generative AI responses for non-generative AI use cases" (Cloudscape generative AI chat).

**Cases**
- Thumbs appear only on hover → always visible under a finished response (Cloudscape).
- A thumbs-down click shows nothing → the button's state and name change, and a thank-you or a short optional form follows (PatternFly, Cloudscape).

**Accessibility**
- [required] [4.1.2 Name, Role, Value](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html): each icon button is named (`Copy`, `Good response`) and its recorded state is exposed.
- [required] [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html): `Copied` and `Feedback submitted` are announced; PatternFly's action tooltip is `aria-live="polite"`.

**Build**
- [weak] *Elements:* a named group of icon buttons under the response (Cloudscape's example names its button group `ariaLabel="Chat bubble actions"`; Fluent's actions are a `role="toolbar"`, vendor's own); a rating is a toggle whose state is an attribute (`aria-pressed`, as Cloudscape's toggle buttons set it).
- [weak] *Focus:* PatternFly moves focus to the feedback card when it opens ("you should generally keep the default focus behavior", [PatternFly messages](https://www.patternfly.org/extensions/chatbot/messages)); its thank-you card closes after 8000 ms by default. Focus on a replaced element is code-standard rule 14.

**Check**
- *Script* could: assert each finished response has named copy and rating buttons visible without hover, and that a rating changes the button's pressed state and announces once.
- *Judgement:* are the feedback reasons the ones the team will act on?

**Sources.** Cloudscape, PatternFly and Carbon guidance and source; Fluent as vendor's own; PAIR as old.

## Errors, refusals and disclaimers

**What good looks like**
- [moderate] **A failure says what failed, inside the conversation, with a way on.** Cloudscape: "display an error alert and include an action to recover, for example, try again" ([Cloudscape generative AI chat](https://cloudscape.design/gen-ai/patterns/generative-ai-chat/)); PatternFly renders "an inline danger alert" in the message ([PatternFly ErrorMessage source](https://github.com/patternfly/chatbot/blob/main/packages/module/src/Message/ErrorMessage/ErrorMessage.tsx)); Carbon's chat has a retry button on its full-panel error view, outside the conversation (Carbon AI Chat source). Fluent: "Name what failed, explain why, and offer two paths forward" ([Fluent responsible AI](https://fluent2.microsoft.design/responsible-AI/), vendor's own). Error wording is [content: *Error messages*](../design/content.md#error-messages).
- [strong] **A short, persistent note says responses can be wrong.** Cloudscape puts the disclaimer in the input's constraint text; PatternFly's footnote is "optional, but strongly recommended" ([PatternFly design guidelines](https://www.patternfly.org/extensions/chatbot/overview/design-guidelines)); GOV.UK: users must understand answers "might not be accurate" ([GOV.UK using AI in services](https://www.gov.uk/service-manual/technology/using-artificial-intelligence-ai-in-services)). Fluent's text: "AI-generated content may be incorrect. Check for accuracy." ([Fluent AI harm](https://fluent2.microsoft.design/ai-harm/), vendor's own).
- [weak] **A refusal is a message, never silence or a vanished reply.** PatternFly: "provide a clear system-level message in the UI so the user isn't left waiting for a response that will never arrive", and "avoid simply deleting the message" ([PatternFly conversation design](https://www.patternfly.org/ai/guidelines/conversation-design)).

**How**
- [weak] The note under the input is not repeated inside responses: Atlassian: "Don't open with filler or self-referential AI disclaimers" ([Atlassian Rovo voice and tone](https://atlassian.design/rovo-ui/voice-and-tone), vendor's own).
- [weak] At the start of the experience, say not to enter personal or sensitive information (PatternFly transparency notices).
- [weak] A disclaimer that must be accepted blocks only the input until accepted: in Carbon's chat the person cannot chat until they accept ([Carbon AI Chat source](https://github.com/carbon-design-system/carbon-ai-chat)). Use it only where a policy requires acceptance.
- [weak] When the assistant fails, let the person take over: PAIR: "often the easiest path forward is to let the user take over" ([PAIR errors and failing](https://pair.withgoogle.com/chapter/errors-failing/), over three years old).

**Cases**
- A network drop mid-response leaves the dots spinning → stop the indicator, show an inline error in that message with `Try again` (Cloudscape, PatternFly).
- Every response begins `As an AI, I may make mistakes` → one note under the input instead (Atlassian, Cloudscape).

**Accessibility**
- [required] [3.3.1 Error Identification](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html) and [4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html): the error is text and announced; Primer announces errors through a live region (vendor's own).

**Build**
- [moderate] *Elements:* the error replaces the message body in place, as an inline alert with its retry `button` ([alert](../components/alert.md)); the message's `data-state` becomes `error`. The disclaimer is a `p` tied to the textarea with `aria-describedby`, or a link `button` with `aria-haspopup="dialog"` opening a popover (PatternFly ChatbotFootnote).

**Check**
- *Script* could: fail the request in a test and assert an inline error with a named retry control inside the message, the indicator gone, and one announcement.
- *Judgement:* does the refusal tell the person what they can do instead?

**Sources.** Cloudscape, PatternFly, Carbon and GOV.UK as linked; Fluent, Atlassian and Primer as vendors' own; PAIR as old.

## Actions the assistant takes

**What good looks like**
- [weak] **The assistant proposes; the person confirms before anything changes.** PatternFly: "Instead of automatically initiating what sounds like a request from a user, the ChatBot should ask users to confirm or deny their intent" ([PatternFly chatbot design guidelines](https://www.patternfly.org/extensions/chatbot/overview/design-guidelines)); PatternFly's tool calls show a card with "actions for running the tool and cancelling" ([PatternFly messages](https://www.patternfly.org/extensions/chatbot/messages)). Fluent: "Ensure users can approve or reject agent actions before they happen" ([Fluent responsible AI](https://fluent2.microsoft.design/responsible-AI/), vendor's own); Shopify's assistant extensions: Sidekick "will suggest changes", "but merchants stay in control of what gets updated" ([Shopify Sidekick](https://shopify.dev/docs/apps/build/sidekick), vendor's own); Primer: "Allow users to review, correct, or reverse actions" ([Primer Copilot principles](https://primer.style/accessibility/foundations/copilot-principles), vendor's own).

**How**
- [weak] What the assistant did stays visible and checkable: Atlassian: "Show the work people can check, while it happens and afterwards" ([Atlassian AI interaction guidelines](https://atlassian.design/rovo-ui/ai-interaction-guidelines), vendor's own).
- [weak] Undo over confirmation where the change is reversible: [interaction: *Undo or confirmation*](../design/interaction.md#undo-or-confirmation).

**Cases**
- `Archive last year's projects` archives 140 projects at once → show the list and an `Archive 140 projects` button; nothing changes until it is pressed (PatternFly, Fluent).

**Accessibility**
- [required] [3.3.4 Error Prevention (Legal, Financial, Data)](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html) for an action that changes data the person cannot get back.

**Build**
- [weak] *Elements:* a proposed action is a card in the conversation with two `button`s named for the outcomes (`Archive 140 projects`, `Cancel`) (PatternFly tool call); after the choice the card's state is an attribute and the buttons are gone, with the result in the live region.

**Check**
- *Script* could: assert no mutating request is sent between a prompt and a confirm press.
- *Judgement:* which actions are reversible enough to skip the confirm?

**Sources.** PatternFly at full weight; Fluent, Shopify, Primer and Atlassian as vendors' own, each a level lower, hence *weak*.

## Conversation history

**What good looks like**
- [moderate] **Past conversations in a panel, grouped by recency, each a link with a title.** Cloudscape groups by "Today, Yesterday, Past 7 days" and then by absolute dates, titles each from "the first user message or an AI-generated summary" ([Cloudscape conversational history](https://cloudscape.design/gen-ai/patterns/conversational-history/)); PatternFly opens a history drawer from the header, with search and a `New chat` button ([PatternFly chatbot design guidelines](https://www.patternfly.org/extensions/chatbot/overview/design-guidelines)).
- [weak] No deletion without consent: Cloudscape: "Avoid auto deletion of conversations without explicit user consent or advance warning" (Cloudscape conversational history).

**Cases**
- Conversations titled "Chat 1", "Chat 2" → title from the first message (Cloudscape).
- History loads slowly → skeleton rows (PatternFly; [feedback: *Loading*](feedback.md#loading)).

**Accessibility**
- [required] [2.4.4 Link Purpose (In Context)](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html): each entry's title says which conversation it is; the icon-only `New chat` button is named (code-standard rule 18).

**Build**
- [moderate] *Elements:* a [drawer](../components/drawer.md) with a search field and a list of links grouped under headings, each with its actions in a [menu](menus.md); the open conversation marked with `aria-current="page"` (Cloudscape list, PatternFly drawer).

**Check**
- *Script* could: assert every history entry has a non-generic title and the open one is marked current.
- *Judgement:* how long should history be kept, and does the person know?

**Sources.** Cloudscape and PatternFly as linked.
