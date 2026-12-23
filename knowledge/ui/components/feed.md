# Feed

A feed is a scrolling list of articles that loads more as the reader nears either end. Think of a news stream, a social timeline or a chat history. This page owns the feed as a component, in design, in Figma and in code. It covers its parts, each article's name and position, loading with `aria-busy`, and the keys between articles. What spans components stays elsewhere. Choosing pages, a load-more button or infinite scroll is [pagination: *Choosing pagination, load more or infinite scroll*](../patterns/pagination.md#choosing-pagination-load-more-or-infinite-scroll). Its [*Load more*](../patterns/pagination.md#load-more) and [*Infinite scroll*](../patterns/pagination.md#infinite-scroll) keep the footer reachable and the depth in the address. A table's version is [tables: *Pagination or load more*](../patterns/tables.md#pagination-or-load-more). What an activity entry says, its order and its timestamps is [dashboards: *Timelines and activity*](../profiles/dashboards.md#timelines-and-activity). A plain list is [list](list.md), one item's surface [card](card.md), and new items arriving at the top [code JavaScript: *Polling and live data*](../../code/javascript.md#polling-and-live-data).

```kb-facts
{
  "kind": "feed",
  "parts": [
    { "part": "feed", "element": null, "role": "feed", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-busy"], "pseudo": [], "keys": ["PageDown", "PageUp", "Control+End", "Control+Home"], "focus": [] },
    { "part": "article", "element": "article", "role": "article", "name": ["aria-labelledby"], "aria": ["aria-describedby", "aria-posinset", "aria-setsize"], "pseudo": [":focus-visible"], "keys": ["Alt+PageDown"], "focus": ["self", "script"] },
    { "part": "load-more", "element": "button", "role": "button", "name": ["content"], "aria": [], "pseudo": [":hover", ":focus-visible", ":active"], "keys": ["Enter", "Space"], "focus": ["self"] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/feed/", "https://www.w3.org/TR/wai-aria-1.2/#feed", "https://www.w3.org/TR/wai-aria-1.2/#article", "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/feed_role"]
}
```

## Overview

**Use when / don't use**
- [strong] Use a feed for a stream of self-contained articles that loads more as the reader scrolls. The APG calls it "a dynamic list of articles that often appears to scroll infinitely" ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)). MDN names news feeds and social media feeds as examples ([MDN feed role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/feed_role)).
- [moderate] Whether a list should load by scrolling at all is [pagination](../patterns/pagination.md#choosing-pagination-load-more-or-infinite-scroll)'s choice. GitLab retired its infinite scroll: "Do not add new usage of this component" and "Use pagination or load more instead" ([Pajamas infinite scroll](https://design.gitlab.com/components/infinite-scroll)). Carbon's loading pattern offers Load more for progressive batches ([Carbon loading pattern](https://carbondesignsystem.com/patterns/loading-pattern/)).
- [contested] **A finite activity list.** Primer renders its timeline as an ordered list behind a flag. EUI's timeline is an `ol` ([Primer timeline](https://primer.style/product/components/timeline/), [EUI timeline source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/timeline/timeline.tsx)). Carbon Labs' activity feed and Microsoft's Web Chat transcript take `role="feed"` ([Carbon Labs ActivityFeed source](https://github.com/carbon-design-system/carbon-labs/blob/main/packages/react/src/v12/components/ActivityFeed/components/ActivityFeed.tsx), [Web Chat accessibility](https://github.com/microsoft/BotFramework-WebChat/blob/main/docs/ACCESSIBILITY.md)). This page follows Primer and EUI for a finite list: an `ol`, and `role="feed"` only once the list loads more as the reader scrolls. WAI-ARIA defines a feed as a list "where scrolling may cause articles to be added" ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed)); Carbon Labs' feed windows and loads, and Web Chat's transcript grows, so both fit that. A list that pages or loads by a button stays an `ol` ([dashboards: *Timelines and activity*](../profiles/dashboards.md#timelines-and-activity)).
- [moderate] A feed is for reading, not for operating a set. The APG contrasts it with a grid, which also loads as people scroll: "a feed is a structure, not a widget" ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)). Rows people select, sort or edit are [data grid](../patterns/data-grid.md).

**Anatomy**
- [required] A labelled feed container holding only articles: "All content inside the feed is contained in an article element" ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/); WAI-ARIA 1.2 [feed](https://www.w3.org/TR/wai-aria-1.2/#feed) requires owned `article`s).
- [moderate] An article in a shipped activity stream holds an avatar or type icon, who, what, when, an optional body and actions. EUI's comment names `timelineAvatar`, `username`, `event`, `timestamp`, `actions` and children ([EUI comment list](https://eui.elastic.co/docs/components/display/comment-list/)). Carbon Labs' event has a what line, a time, an outcome and up to two actions (source above).
- [moderate] A loading part at the loading end. GitLab: "A loading spinner appears at the bottom of the list for the duration of the load time" ([Pajamas infinite scroll](https://design.gitlab.com/components/infinite-scroll)). React Aria renders a load-more item with a spinner at the end of the list ([React Aria ListBox](https://react-aria.adobe.com/ListBox)).
- [weak] An optional button at either end that loads more on request. WAI-ARIA allows it as an alternative to loading ahead: a control "that lets the user request more articles to be loaded" ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed)). Its use is [pagination: *Load more*](../patterns/pagination.md#load-more).

## Articles, names and position

**Use when / don't use**
- [strong] Every article in a feed carries a name and its position in the feed ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/); WAI-ARIA 1.2 [article](https://www.w3.org/TR/wai-aria-1.2/#article) allows `aria-posinset` and `aria-setsize` in a feed).

**How**
- [strong] **Name and description.** Each article has `aria-labelledby` pointing at its distinguishing title. `aria-describedby` pointing at its main content is "optional but strongly recommended" ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)). Both let a screen reader skim from article to article.
- [strong] **Position.** `aria-posinset` is the article's place in the whole feed. `aria-setsize` is the count loaded or the feed's total; `-1` when the total is unknown ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/), [MDN feed role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/feed_role)). Carbon Labs sets both on each event (source above).
- [strong] **Focusable articles.** Each article takes `tabindex="-1"` or `0`, so focus can land on it ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed): "Authors SHOULD make each article in a feed focusable"). Carbon Labs uses `-1` (source above).
- [moderate] **Scrolled into view.** An article scrolls into view when it or anything in it takes focus ([MDN feed role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/feed_role)). The APG puts that scrolling on the page's code ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)).
- [weak] **Groups by day.** Carbon Labs puts day `section`s with `h3` headings directly inside its feed (source above). WAI-ARIA expects only articles there ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed)).

**Cases**
- A screen reader announces "article" forty times with no title → label each article by its headline or its what line.
- Article 427 announces "1 of 20" after the window reloads → `aria-posinset` counts from the feed's start, not the window's.
- A chat history renames each article "message" with `aria-roledescription` → Web Chat dropped that. Its support on Android and iOS was "limited to nothing" ([Web Chat accessibility](https://github.com/microsoft/BotFramework-WebChat/blob/main/docs/ACCESSIBILITY.md)).

**Accessibility**
- [required] 1.3.1 and 4.1.2: the feed and each article have names, and position is in the markup.
- [required] 2.4.7: an article that takes focus shows it ([code accessibility: *Focus management*](../../code/accessibility.md#focus-management)).

**Build**
- [strong] `article` elements, each labelled by its own heading's `id`; the level follows the page's outline. Atlassian recommends headings with comments and renders `h3` by default ([Atlassian comment](https://atlassian.design/components/comment/usage)). EUI asks for a label on the comment list ([EUI comment list](https://eui.elastic.co/docs/components/display/comment-list/)).
- [required] The markup reads in order without script (code-standard rule 1), and type icons carry names (code-standard rule 18).

**Check**
- *Script:* could assert that every child of a `role="feed"` is an `article` with an accessible name, `aria-posinset` and `aria-setsize`.
- *Judgement:* skimming titles alone, can a reader tell one article from the next?

**Sources:** the APG and WAI-ARIA 1.2; MDN; Carbon Labs and Web Chat source and docs; Atlassian and EUI docs.

## Loading and aria-busy

**Use when / don't use**
- [strong] A feed is marked busy while articles are added or removed in several DOM steps (WAI-ARIA 1.2 [feed](https://www.w3.org/TR/wai-aria-1.2/#feed): "authors SHOULD set aria-busy to true on the feed element before the changes are made").

**How**
- [strong] **Busy, then not busy.** `aria-busy` returns to `false` after the change. The APG: "it is extremely important that aria-busy is set to false when the operation is complete" ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)). MDN warns the reader may otherwise miss updates ([MDN feed role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/feed_role)). Carbon Labs ties it to its `loading` prop (source above).
- [strong] **Load ahead of the reader.** WAI-ARIA asks authors to load more before focus reaches an article at either end ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed)). React Aria's `scrollOffset` triggers it early, by default one full height of the scroll area ([React Aria ListBox](https://react-aria.adobe.com/ListBox), [useLoadMoreSentinel source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/utils/useLoadMoreSentinel.ts)).
- [contested] **What triggers a load.** React Aria and Carbon Labs observe a sentinel's distance from the scroll edge (sources above). GitLab loads once the reader reaches the 20th item, and emits `bottom-reached` and `top-reached` ([Pajamas infinite scroll](https://design.gitlab.com/components/infinite-scroll)). This page follows the distance: it loads ahead of the reader whatever the articles' heights, as WAI-ARIA asks, while an item count fires late when articles are tall; GitLab has also retired its component.
- [strong] **Add and remove at the ends only.** WAI-ARIA: "Authors SHOULD avoid inserting or removing articles in the middle of a feed" ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed)). New items for the top wait behind a button ([code JavaScript: *Polling and live data*](../../code/javascript.md#polling-and-live-data)).
- [weak] **Announce through a separate region.** Web Chat narrates new activities by its own live region, not by the feed ([Web Chat accessibility](https://github.com/microsoft/BotFramework-WebChat/blob/main/docs/ACCESSIBILITY.md)).

**Cases**
- `aria-busy` stays true after a failed fetch → set it false in the error path too.
- The spinner shows at the bottom while new articles arrive at the top → put the loading part at the end that is loading.
- A windowed feed drops 200 articles and the reader's place jumps → remove only articles out of view, never the focused one.

**Accessibility**
- [required] 4.1.3: a finished load or a failure is announced without moving focus ([code accessibility: *Live regions and status messages*](../../code/accessibility.md#live-regions-and-status-messages)).

The bypass and pause criteria for a feed that loads by itself are [pagination: *Infinite scroll*](../patterns/pagination.md#infinite-scroll)'s.

**Build**
- [weak] An `IntersectionObserver` watches a sentinel at each loading end, as Carbon Labs does with a `rootMargin` ahead of the edge (source above).
- [required] A real load-more link stays behind the observer for readers without script (code-standard rule 20). A removal keeps the reader's place (code-standard rule 14). One script enhances every feed (code-standard rule 36).

**Check**
- *Script:* could load the next batch headless and assert that `aria-busy` was true during the insert and false after it, even on failure.
- *Judgement:* does a reader moving by Page Down ever reach the end before the next batch has arrived?

**Sources:** WAI-ARIA 1.2 and the APG; MDN; React Aria docs and source; Carbon Labs and Web Chat source and docs; GitLab Pajamas.

## Keyboard

**Use when / don't use**
- [strong] Every feed offers keys to move between articles: "Authors SHOULD provide keyboard commands for moving focus among articles in a feed" ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed)).

**How**
- [moderate] **The APG's keys.** With focus inside the feed, Page Down moves to the next article and Page Up to the previous one. Control+End moves to the first focusable element after the feed, Control+Home to the first before it ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)).
- [moderate] **Document the keys.** The feed role "is not associated with any well-established keyboard conventions". So the APG asks for discoverable key documentation ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)). How a shortcut is exposed is [code accessibility: *Keyboard shortcuts*](../../code/accessibility.md#keyboard-shortcuts).
- [contested] **Arrows or pages.** The APG recommends Page Up and Page Down. Web Chat moves through its transcript with the Up and Down arrows, on a focusable group using `aria-activedescendant` ([Web Chat accessibility](https://github.com/microsoft/BotFramework-WebChat/blob/main/docs/ACCESSIBILITY.md)). Carbon Labs binds no feed keys (source above). This page follows the APG: Page Up and Down leave the arrows to scrolling and to a screen reader's own reading keys, and focus lands on each article as WAI-ARIA asks. Web Chat's arrows need its transcript to be one focusable group with `aria-activedescendant`, a different structure from a feed of focusable articles.
- [moderate] **Nested feeds.** A comment thread inside an article can be a feed of its own. The APG offers Tab, or a key such as Alt+Page Down, to enter it; Control+End then moves to the next outer article ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)).
- [moderate] **A widget inside wins.** Where an article holds a widget that uses these keys, the widget takes them. The reader leaves it to use the feed's ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)).

**Cases**
- Page Down scrolls the page but focus stays on article 3 → move focus to the next article and scroll it into view.
- A keyboard reader cannot get past the feed to the footer → Control+End, and the hand-off [pagination](../patterns/pagination.md#infinite-scroll) describes.
- A text area in a comment takes Page Down → expected; the reader tabs out of it first.

**Accessibility**
- [required] 2.1.1 and 2.1.2: every article and the content after the feed are reachable by keyboard, with no trap.

**Build**
- [moderate] The key handler sits on the feed, since the APG's keys work "When focus is inside the feed" ([APG feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/)). Focus moves to an `article`, never to the feed itself.

**Check**
- *Script:* could focus the first article, press Page Down, and assert focus is on the second; press Control+End and assert focus left the feed.
- *Judgement:* are the keys written where a keyboard reader would look?

**Sources:** the APG and WAI-ARIA 1.2; Web Chat docs; Carbon Labs source.

## In Figma

**Layers**
- [required] Auto layout throughout (figma-standard rule 33), and each layer named for its role (figma-standard rule 10).
- [moderate] No kit read draws a feed container, a loading end or a load-more part. Two draw a feed's entry. Elastic draws `Comment <EuiComment>` and `Timeline item`; Atlassian draws `❖ Comment` with avatar, header and actions (the Elastic and Atlassian kits, read 2026-12-22).
- [weak] **How many entries.** Elastic's `Comment list` and `Timeline` toggle `Item 1` to `Item 6` booleans. Its timeline item takes content in a `Slot` (the Elastic kit, read 2026-12-22). figma-standard rule 38 departs: entries that carry variants go in a slot.

**Properties**
- [required] Text a consumer sets (author, what, time, body) is a text property (figma-standard rules 21 and 37). Atlassian's kit names `✏️ content`, and its header part carries the author and time (the Atlassian kit, read 2026-12-22).
- [required] An optional part's boolean sits directly above what fills it (figma-standard rule 5). Atlassian's kit draws `actions` and `header` booleans, Elastic's `Actions` and `Children` (the Atlassian and Elastic kits, read 2026-12-22).

**Variants and states**
- [weak] Atlassian draws `highlighted` and `isSaving` on a comment; Elastic a `Color` axis on its comment (the Atlassian and Elastic kits, read 2026-12-22).
- [required] An article that takes focus has a Focus state, visibly drawn (figma-standard rule 39). No kit read draws it.
- [required] A highlighted article differs from its Rest sibling by more than colour (figma-standard rule 61).

**Tokens**
- [required] Every fill, stroke, padding, gap and radius is bound to a token (figma-standard rules 24, 28 and 29). A feed's own tokens follow figma-standard rule 49.

**Check**
- *Script*: figma-components-audit runs the rules cited above.
- *Judgement*: stacked ten deep with a loading part at the end, does the feed still read as separate articles?

**Sources.** The Elastic and Atlassian kits, read 2026-12-22. The Primer kit draws a `CommentBox` only. The Carbon, Cloudscape, PatternFly and USWDS kits draw pagination but no feed. The Material 3, Fluent 2 and Codex kits draw neither (each kit, read 2026-12-22).

## Alignment with code

**Structure**
- [moderate] Code splits a container from the entry it repeats. EUI has `EuiCommentList` and `EuiComment`, `EuiTimeline` and `EuiTimelineItem`; Primer has `Timeline` and `Timeline.Item` (sources above). The Figma list and entry sets mirror them.
- [contested] **Entries as data or as children.** Carbon Labs' `ActivityFeed` takes an `events` array; EUI and Primer take children (sources above).

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10):

  | Figma | Code |
  |---|---|
  | The list's label | `aria-labelledby` or `aria-label` on the feed |
  | Entry booleans or a slot | the articles rendered, each with `aria-posinset` and `aria-setsize` |
  | `Actions`, `actions` | the entry's action buttons |
  | `Children` | a nested comment thread, or a nested feed |
  | A loading part | `aria-busy="true"` on the feed, a spinner at the loading end |
  | `State=Focus` | `:focus-visible` on the article, set by the browser |

**States**
- [required] The browser sets focus; script sets `aria-busy` and position, since a feed has no native state (WCAG 4.1.2).

**Differences**
- [weak] Elastic's fixed `Item 1` to `Item 6` have no code counterpart. Code renders as many articles as have loaded (the Elastic kit, read 2026-12-22).

**Check**
- *Script*: the component contract lists both sets beside the code's components and props (design-code-parity).
- *Judgement*: does the loading part in Figma sit where code shows it?

**Sources.** EUI, Primer and Carbon Labs source and docs as linked; the Elastic and Atlassian kits, read 2026-12-22.

## In code

**Element**
- [required] HTML has no feed element: a container with `role="feed"` holds `article` elements ([WAI-ARIA 1.2 feed](https://www.w3.org/TR/wai-aria-1.2/#feed)). MDN's example uses a `section` ([MDN feed role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/feed_role)).
- [required] An article is not a landmark, and articles nest for comments ([WAI-ARIA 1.2 article](https://www.w3.org/TR/wai-aria-1.2/#article): "An article is not a navigational landmark").
- [weak] Web Chat renders the feed only once it holds an article, since an empty feed is invalid ([Web Chat accessibility](https://github.com/microsoft/BotFramework-WebChat/blob/main/docs/ACCESSIBILITY.md)).

**Props**
- [moderate] Container: a name, the entries, a loading flag and a load handler. React Aria has `onLoadMore`, `isLoading` and `scrollOffset` ([React Aria ListBox](https://react-aria.adobe.com/ListBox)); Carbon Labs has `events`, `loading` and `label` (source above).
- [weak] Carbon Labs adds category filters, and windowing past 200 events with `windowAt` (source above).

**Check**
- *Script*: could render the feed headless and assert `role="feed"` with a name, articles only as children, and `aria-busy="false"` at rest.
- *Judgement*: does every key in the APG's table do what it says?

**Sources.** WAI-ARIA 1.2 and the APG; MDN; React Aria, Carbon Labs, Web Chat, EUI and Primer source and docs as linked.
