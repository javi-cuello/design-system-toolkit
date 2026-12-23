# Avatar

An avatar is a small image standing for a person or an entity: a photo, their initials, or a placeholder icon. An avatar group shows several in a row, with a count for the rest. This page owns both as components, in design, in Figma and in code: content, fallback, shape, size, naming, presence and overflow. What others own stays there. A circle for a person is [visual: *Elevation, borders, radius and shape*](../design/visual.md#elevation-borders-radius-and-shape). `alt` beside a name is [HTML semantics: *Images and alt*](../../code/html-semantics.md#images-and-alt). The avatar that opens an account menu is [menus: *Account menu*](../patterns/menus.md#account-menu). Account rows are [authentication: *Switching accounts*](../patterns/authentication.md#switching-accounts). A count or status on its own is a [badge](badge.md); an avatar inside a chip is [chip](chip.md)'s. Related: [tooltip](tooltip.md), [popover](popover.md), [file upload](file-upload.md) (choosing a new photo).

```kb-facts
{
  "kind": "avatar",
  "parts": [
    { "part": "avatar", "element": "img", "role": "img", "name": ["alt", "aria-label"], "aria": ["aria-hidden"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "avatar group", "element": "ul", "role": "list", "name": ["aria-label", "aria-labelledby"], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "overflow indicator", "element": "button", "role": "button", "name": ["content", "aria-label"], "aria": ["aria-haspopup", "aria-expanded"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] }
  ],
  "sources": ["https://html.spec.whatwg.org/multipage/images.html#alt", "https://www.w3.org/TR/wai-aria-1.2/#img", "https://www.w3.org/TR/wai-aria-1.2/#list", "https://www.w3.org/WAI/ARIA/apg/patterns/button/", "https://www.w3.org/WAI/tutorials/images/decorative/"]
}
```

## Overview

**Use when / don't use**
- [strong] Use to show who: the author of a comment, an assignee, the signed-in person, a team's members. Primer's kit: "an image that represents a user or organization". Atlassian's: "a visual representation of a user or entity". PatternFly's: "a visual used to represent a user" (the Primer, Atlassian and PatternFly kits, read 2026-12-22).
- [moderate] Don't use for a product, a file type or a status; that is an icon or a [badge](badge.md). PatternFly places its avatar "typically … to represent the current user in the masthead" ([PatternFly avatar guidelines](https://www.patternfly.org/components/avatar/design-guidelines)). Atlassian keeps square avatars for "a project, repository or space" ([Atlassian avatar](https://atlassian.design/components/avatar/usage)).
- [moderate] Material 3, GOV.UK and USWDS ship no avatar component; Carbon ships `UserAvatar` in code but draws none in its kit. Material's kit draws a "Generic avatar" placeholder only (the Carbon and Material 3 kits, read 2026-12-22).

**Anatomy**
- [strong] A shape holding one content: an image, initials, or a placeholder icon. Fluent's kit has a `Type` axis of `Image`, `Icon` and `Initials`. Elastic's has a `Content` axis of the same three (the Fluent 2 and Elastic kits, read 2026-12-22). MUI renders an image, children or an icon ([MUI Avatar source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Avatar/Avatar.js)).
- [moderate] Optional marks on the edge: presence (available, busy, away) and a status. Atlassian puts presence bottom right and status top right ([Atlassian avatar](https://atlassian.design/components/avatar/usage)); Fluent carries a presence badge and an activity ring ([Fluent avatar usage](https://fluent2.microsoft.design/components/web/react/core/avatar/usage)).
- [strong] A group is avatars in a row, overlapped or spaced, ending in "+N" for the rest. Atlassian, Fluent and MUI ship `AvatarGroup`, Primer `AvatarStack` ([Avatar groups](#avatar-groups)).

## Avatars

**Use when / don't use**
- [strong] Show the avatar beside the person's name where space allows; the avatar alone suits dense, repeated places (a stack, a table column, a header). Polaris asks for empty alt "if the name appears next to the avatar as text" ([Polaris avatar](https://shopify.dev/docs/api/app-home/polaris-web-components/media-and-visuals/avatar)). Primer asks for alt "when the Avatar is used without the user's name next to it" ([Primer avatar](https://primer.style/product/components/avatar/)). Atlassian drops the name "for decorative images" ([Atlassian avatar](https://atlassian.design/components/avatar/usage)).
- [weak] Don't add a tooltip to an avatar that cannot take focus. Atlassian: such a tooltip "won't work for keyboard users and screen readers" ([Atlassian avatar](https://atlassian.design/components/avatar/usage)). The general rule is [tooltip: *Tooltips*](tooltip.md#tooltips)'s.

**How**
- [strong] **Content falls back in order:** the image; with none, or a failed load, initials from the name; with no name, a placeholder icon. MUI renders a loaded image, then children, then the first letter of `alt`, then a person icon ([MUI Avatar source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Avatar/Avatar.js)). Polaris shows initials "when no image is provided or fails to load" ([Polaris avatar](https://shopify.dev/docs/api/app-home/polaris-web-components/media-and-visuals/avatar)). Fluent shows its icon only with neither ([Fluent useAvatar](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/Avatar/useAvatar.tsx)).
- [required] The placeholder renders only when the image is missing, never under it (code-standard rule 12).
- [strong] **Initials** are one or two letters. Fluent takes two, one at 16 px and under ([Fluent useAvatar](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/Avatar/useAvatar.tsx)). Cloudscape ignores characters past two ([Cloudscape avatar source](https://github.com/cloudscape-design/chat-components/blob/main/src/avatar/internal.tsx)). Elastic's `initialsLength` is 1 or 2 ([Elastic avatar source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/avatar/avatar.tsx)). Carbon takes the first two capitals ([Carbon UserAvatar source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/UserAvatar/UserAvatar.tsx)).
- [moderate] **Initials colour** is derived from the name, so one person keeps one colour everywhere. Fluent's `colorful` hashes the name or an `idForColor` ([Fluent Avatar types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/Avatar/Avatar.types.ts)); Elastic picks a palette colour from the name ([Elastic avatar source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/avatar/avatar.tsx)).
- [contested] **Shape for what is not a person.** For bots and AI agents Primer uses a square ([Primer avatar](https://primer.style/product/components/avatar/)); Atlassian a hexagon ([Atlassian avatar](https://atlassian.design/components/avatar/usage)). Fluent's square means a group of people ([Fluent avatar usage](https://fluent2.microsoft.design/components/web/react/core/avatar/usage)). The circle for a person is [visual](../design/visual.md#elevation-borders-radius-and-shape)'s.
- [strong] **Sizes** come from a fixed list, the default between 20 and 32 px. Primer runs 16 to 64, default 20 ([Primer avatar](https://primer.style/product/components/avatar/)). Atlassian runs 16 to 128, default 32 ([Atlassian avatar types](https://unpkg.com/@atlaskit/avatar@31.0.10/dist/types/avatar.d.ts)). Fluent runs 16 to 128, default 32 ([Fluent Avatar types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/Avatar/Avatar.types.ts)). Spectrum 2 defaults to 24 ([Spectrum 2 Avatar source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Avatar.tsx)).
- [moderate] **A thin border** separates a photo from a surface of the same tone. PatternFly has `isBordered` ([PatternFly Avatar source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/Avatar/Avatar.tsx)). Primer's kit strokes every avatar with `avatar/borderColor` (the Primer kit, read 2026-12-22).

**Cases**
- A comment shows the avatar and the author's name → `alt=""` on the avatar; the name is read once.
- An assignee column shows avatars only → each is named by the person's name.
- A photo fails to load and the broken-image icon shows → initials, then the icon (MUI hides the broken image).
- A logo with a transparent background shows the placeholder through it → the placeholder renders only without an image (code-standard rule 12).
- White initials on a pale generated colour → a palette whose every colour meets 1.4.3 with its text.
- An AI agent drawn as a circle among people → the project's non-person shape, one for all agents.

**Accessibility**
- [required] 1.1.1: an avatar standing alone carries the person's name; one beside the name is hidden. The cases are [HTML semantics: *Images and alt*](../../code/html-semantics.md#images-and-alt)'s.
- [strong] Initials or an icon read as one image named by the person, the letters hidden. Fluent sets `role="img"` and `aria-label` on the root ([Fluent useAvatar](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/Avatar/useAvatar.tsx)). Elastic hides the initials and labels the box ([Elastic avatar source](https://github.com/elastic/eui/blob/main/packages/eui/src/components/avatar/avatar.tsx)). PatternFly and Cloudscape set `role="img"` with a label ([PatternFly Avatar source](https://github.com/patternfly/patternfly-react/blob/main/packages/react-core/src/components/Avatar/Avatar.tsx), [Cloudscape avatar source](https://github.com/cloudscape-design/chat-components/blob/main/src/avatar/internal.tsx)).
- [required] 1.4.3: initials meet text contrast against their fill, in every mode.
- [required] An avatar that is a link or a button is named by the person or the destination (code-standard rule 18). It shows its focus (2.4.7).

**Build**
- [required] An image avatar is an `img` with `alt`. An initials or icon avatar is a `span` with `role="img"` and `aria-label`, its letters hidden ([WAI-ARIA 1.2: img](https://www.w3.org/TR/wai-aria-1.2/#img)).
- [strong] A failed load swaps to the fallback. MUI listens for the image's `error` ([MUI Avatar source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Avatar/Avatar.js)). Radix tracks `loading`, `loaded` and `error`, and can delay its fallback with `delayMs` ([Radix Avatar source](https://github.com/radix-ui/primitives/blob/main/packages/react/avatar/src/avatar.tsx)). Polaris falls back on a failed or slow load.
- [moderate] An avatar that acts sits inside its `a` or `button`. Atlassian renders a button or link from `onClick` or `href` ([Atlassian avatar types](https://unpkg.com/@atlaskit/avatar@31.0.10/dist/types/avatar.d.ts)); Carbon wraps its tooltip avatar in a `button` ([Carbon UserAvatar source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/UserAvatar/UserAvatar.tsx)).

**Check**
- *Script:* could assert that every avatar `img` has `alt` and every initials avatar a name. No placeholder should render beside a loaded image.
- *Judgement:* is the name read once, by the avatar or by the text beside it?

**Sources:** Primer, Polaris and Atlassian docs for when to name; MUI, Fluent, Polaris, Radix, Elastic, Cloudscape and Carbon source for the fallback and initials. Cloudscape makes every avatar focusable (`tabIndex={0}`) to show its tooltip, against Atlassian's advice.

## Presence and status

**Use when / don't use**
- [moderate] Use presence where availability changes what someone does next: chat, assigning, a call. Fluent and Atlassian ship it; Primer, PatternFly and Polaris do not.
- [weak] A status mark (approved, declined, locked) on an avatar is Atlassian's alone ([Atlassian avatar](https://atlassian.design/components/avatar/usage)); a status standing alone is a [badge](badge.md).

**How**
- [moderate] The mark sits on the avatar's edge, ringed in the surface colour, sized with the avatar. Atlassian puts presence bottom right and status top right; Fluent puts presence bottom right ([Fluent avatar usage](https://fluent2.microsoft.design/components/web/react/core/avatar/usage)).
- [moderate] Each presence differs by shape or icon, not colour alone. Atlassian's online, busy, focus and offline marks differ in form (the Atlassian kit, read 2026-12-22); Fluent's presence badges carry icons.
- [weak] At 32 px and under, give the presence in text too. Fluent finds the badge hard to see "on medium avatars (32px) and smaller". It adds "a textual representation of their status, like a tooltip" ([Fluent avatar usage](https://fluent2.microsoft.design/components/web/react/core/avatar/usage)).

**Cases**
- A green dot is the only sign someone is online → a shape per presence, and the word in the avatar's name.
- A presence dot on a 16 px avatar → drop it, or say the presence in text beside it.

**Accessibility**
- [required] 1.4.1: presence is not told by colour alone. 1.4.11: the mark meets non-text contrast against its ring.
- [moderate] The presence joins the avatar's name. Atlassian's default label reads "John Smith (online)" ([Atlassian avatar types](https://unpkg.com/@atlaskit/avatar@31.0.10/dist/types/avatar.d.ts)); Fluent points `aria-labelledby` at the name and the badge ([Fluent useAvatar](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/Avatar/useAvatar.tsx)).

**Build**
- [moderate] The mark is part of the avatar, positioned on its box. Its word is in the avatar's accessible name, as Atlassian and Fluent build it (above).

**Check**
- *Script:* could assert that an avatar with a presence mark carries the presence in its accessible name.
- *Judgement:* with colour removed, can each presence still be told apart?

**Sources:** Atlassian and Fluent docs, source and kits as linked.

## Avatar groups

**Use when / don't use**
- [strong] Use for the people on one thing (a document's editors, a card's assignees) where the count matters more than each name. Atlassian, Fluent, MUI and Primer ship one.
- [weak] Don't use where each person needs an action of their own; that is a list of people with their names.

**How**
- [strong] **Show up to five,** then "+N" for the rest. Atlassian: "Stacked groups are limited to five avatars" ([Atlassian avatar group](https://atlassian.design/components/avatar-group/usage)). MUI's `max` defaults to 5 ([MUI AvatarGroup source](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/AvatarGroup/AvatarGroup.js)). Fluent: "the fifth avatar slot can show an overflow avatar" ([Fluent avatar group usage](https://fluent2.microsoft.design/components/web/react/core/avatargroup/usage)).
- [strong] **"+N" counts the hidden ones,** not the total: Atlassian, MUI, and Fluent, which shows "99+" past 99 ([Fluent AvatarGroupPopover](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/AvatarGroupPopover/useAvatarGroupPopover.tsx)).
- [moderate] **The indicator opens the full list** of names. Atlassian shows a dropdown of the hidden people ([Atlassian avatar group](https://atlassian.design/components/avatar-group/usage)). Fluent's overflow "can generally display a popup menu with a detailed list of people" ([Fluent avatar group usage](https://fluent2.microsoft.design/components/web/react/core/avatargroup/usage)).
- [strong] **Layouts** are spread with a gap, or stacked with overlap. Fluent ships `spread`, `stack` and `pie`; Atlassian `stack` and `grid`; Primer `cascade` and `stack` ([Primer AvatarStack source](https://github.com/primer/react/blob/main/packages/react/src/AvatarStack/AvatarStack.tsx)); MUI overlaps by `spacing`.
- [moderate] **Overlapped avatars are cut out** by a ring in the surface colour. Primer's kit strokes each stacked avatar with `bgColor/default`. Elastic's kit adds a white border, recoloured "to match that of your parent" (the Primer and Elastic kits, read 2026-12-22).
- [moderate] **No group below 24 px.** Atlassian drops 16 and 20: "the more indicator cannot be displayed in an accessible manner" ([Atlassian avatar group types](https://unpkg.com/@atlaskit/avatar-group@14.4.20/dist/types/components/avatar-group.d.ts)). Fluent swaps the count for an icon below 24 ([Fluent AvatarGroupPopover](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/AvatarGroupPopover/useAvatarGroupPopover.tsx)).

**Cases**
- Twelve editors shown as twelve overlapping avatars → four and "+8".
- "+8" that does nothing → a button opening the list of the eight.
- Two groups on one page, both announced `avatar group` → a label for each ("Editors", "Viewers").

**Accessibility**
- [moderate] The group is a named list. Atlassian announces "list, avatar group, X items", and asks a unique `label` where several groups share a page ([Atlassian avatar group types](https://unpkg.com/@atlaskit/avatar-group@14.4.20/dist/types/components/avatar-group.d.ts)).
- [required] The overflow indicator is a button named for what it reveals, reachable and operated by keyboard (4.1.2, 2.1.1). Atlassian's default name is `N more people`.

**Build**
- [contested] The group's element. Atlassian renders a list with `aria-label` ([Atlassian avatar group types](https://unpkg.com/@atlaskit/avatar-group@14.4.20/dist/types/components/avatar-group.d.ts)). Spectrum 2 renders a `role="group"` with a label ([Spectrum 2 AvatarGroup source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/AvatarGroup.tsx)). MUI and Primer render an unnamed `div`.
- [moderate] The indicator is a `button` with `aria-haspopup` and `aria-expanded`, opening a list in a [popover](popover.md). Atlassian takes `onMoreClick`; Fluent opens a popover holding a `role="list"` ([Fluent AvatarGroupPopover](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/AvatarGroupPopover/useAvatarGroupPopover.tsx)).
- [weak] Primer's stack spreads on hover, and takes `tabIndex={0}` to spread from the keyboard; `disableExpand` turns that off ([Primer AvatarStack source](https://github.com/primer/react/blob/main/packages/react/src/AvatarStack/AvatarStack.tsx)).

**Check**
- *Script:* could assert that a group shows at most five avatars and a named indicator button. The group itself should have a name.
- *Judgement:* can a keyboard user reach the names of everyone in the group?

**Sources:** Atlassian, Fluent, MUI, Primer and Spectrum 2 docs and source as linked; the Primer and Elastic kits for the cut-out ring.

## In Figma

**Layers**
- [required] Auto layout, the content filling the shape (figma-standard rule 33). Each layer is named for its role, the same in every variant: `Image`, `Initials`, `Icon`, `Presence`, `Status` (figma-standard rule 10). Fluent's kit names its layers `Fill`, `Initials string`, `Presence Badge` and `Activity ring` (the Fluent 2 kit, read 2026-12-22).
- [required] The group places `Avatar` instances and an overflow indicator, never redrawn avatars (figma-standard rule 53). Atlassian's group holds `<Avatar>` instances and a `<MoreIndicator>`; Fluent's holds `Avatar/Avatar` instances (the Atlassian and Fluent 2 kits, read 2026-12-22).

**Properties**
- [strong] Content is a variant axis. Fluent has `Type` (`Image`, `Icon`, `Initials`) and Elastic `Content` (`Initials`, `Image`, `Icon`). Material has `Style` (`Avatar`, `Monogram`, `Check`) (the Fluent 2, Elastic and Material 3 kits, read 2026-12-22).
- [required] Initials are a text property (figma-standard rule 37). Fluent exposes `Initials string (2 max)` and `Initials string (1 max)`; Material exposes `Letter`.
- [contested] Presence. Atlassian draws a `presence` axis (`none`, `online`, `busy`, `focus`, `offline`). Fluent draws a `Presence badge` boolean over a nested badge (the Atlassian and Fluent 2 kits, read 2026-12-22). A boolean sits directly above what it reveals (figma-standard rule 5).
- [strong] Shape is a property. Primer has a `square` boolean and Atlassian `appearance` (`default`, `square`, `hexagon`). Elastic has `Type` (`User`, `Spaces`) (the Primer, Atlassian and Elastic kits, read 2026-12-22).

**Variants and states**
- [strong] Every kit draws sizes. Primer runs `16px` to `64px`, Atlassian `xsmall (16px)` to `xxlarge (128px)`, Fluent `16` to `120`. Elastic runs `Small - 24px` to `X-Large - 64px`, PatternFly `small` to `XL` (kits read 2026-12-22). The t-shirt scale is figma-standard rule 6's. Where the code takes numbers, figma-standard rule 56 decides.
- [weak] A static avatar has no `State` axis. Atlassian's kit alone draws `state` (`default`, `hover`, `press`, `focus`), `isInteractive`, `isDisabled` and `selected`; where an avatar acts, figma-standard rule 39 asks its focus.
- [strong] The group is its own set. Atlassian's has `appearance` (`stack`, `grid`) and `size`. Fluent's has `Layout` (`Spread`, `Stack`), beside an `Avatar pie` set. Primer's has `alignment` (`left`, `right`) and `Avatars` (`5` to `2`) (kits read 2026-12-22).
- [required] The group sets the size of the avatars it places (figma-standard rule 7). Primer's code sizes the stack from its smallest child ([Primer AvatarStack source](https://github.com/primer/react/blob/main/packages/react/src/AvatarStack/AvatarStack.tsx)).

**Tokens**
- [required] The corner radius, border, initials fill and initials text are bound as figma-standard rules 24, 28 and 29 ask. Primer binds `borderRadius/full` and `avatar/borderColor`; Fluent `Avatar corner radius`; Atlassian `Radius Full Round` (kits read 2026-12-22).
- [required] Initials meet the project's contrast floor on every generated fill, in every mode (figma-standard rule 32).
- [required] Presences differ by more than colour (figma-standard rule 61).
- [required] Avatar component tokens, where the project has them, are named as figma-standard rule 49 asks; [tokens](../../code/tokens.md) works through `Component/Avatar/Container/background-photo` as its example.

**Check**
- *Script:* figma-components-audit runs the rules cited above on the sets. The contract lists `Type`, `Size`, shape and presence; one with no code counterpart shows in the parity report.
- *Judgement:* does every initials colour pass contrast in dark mode as well as light?

**Sources.** The Primer, Atlassian, Fluent 2, Elastic, PatternFly and Material 3 kits, read 2026-12-22. The Carbon, Cloudscape, Codex and USWDS kits draw no avatar.

## Alignment with code

**Structure**
- [strong] Code ships the avatar and the group as two components: Atlassian, Fluent, MUI and Spectrum 2 `Avatar` and `AvatarGroup`, Primer `Avatar` and `AvatarStack`. The two Figma sets mirror them.
- [weak] Primer's Code Connect maps its kit's `size` and `square` to the same props, and the stack's children only ([Primer Avatar.figma.tsx](https://github.com/primer/react/blob/main/packages/react/src/Avatar/Avatar.figma.tsx)).

**Mapping**
- [required] Each Figma axis maps to one prop or attribute, recorded once (code-standard rule 9; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Type=Image` | `src` set |
  | `Type=Initials`, `Initials` | `name` set without `src`, or `initials` |
  | `Type=Icon` | neither set |
  | `Size` | `size` |
  | Shape (`square`, `appearance`) | `square`, `shape` or `appearance` |
  | Presence | `presence`, or a `badge` slot |
  | Group layout | `layout`, `appearance` or `variant` |

**States**
- [weak] A static avatar has no pointer states; an acting one takes the `:hover`, `:active` and `:focus-visible` of its `a` or `button`.
- [moderate] Loading belongs to the image. Radix tracks `idle`, `loading`, `loaded` and `error`; Cloudscape takes a `loading` prop ([Cloudscape avatar interfaces](https://github.com/cloudscape-design/chat-components/blob/main/src/avatar/interfaces.ts)). No kit draws it (figma-standard rule 52).

**Differences**
- [strong] Code has no content-type prop: it shows what the props it is given allow. Fluent, MUI and Polaris pick image, initials or icon from `src` and the name alone, so the `Type` axis maps to which prop is set.
- [strong] Code sizes are pixel numbers in Primer, Fluent and Spectrum 2, and names in Atlassian, PatternFly and Carbon. A project's Figma values follow its code (figma-standard rule 56).

**Check**
- *Script:* the component contract lists both sets beside the code's components; an axis with no prop shows in the parity report (design-code-parity).
- *Judgement:* does a `Type=Initials` frame match what code renders for a name with no image?

**Sources.** Primer Code Connect, Fluent, MUI, Radix and Cloudscape source as linked; figma-standard rules 52 and 56.

## In code

**Element**
- [contested] Primer, Spectrum 2, PatternFly and MUI render an image avatar as an `img`. Fluent, Atlassian, Cloudscape and Elastic wrap the content in a `span` or `div` with `role="img"`, the inner image hidden ([Fluent useAvatar](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-avatar/library/src/components/Avatar/useAvatar.tsx)). Both expose one named image.
- [contested] Primer and Spectrum 2 default `alt` to empty ([Primer Avatar source](https://github.com/primer/react/blob/main/packages/react/src/Avatar/Avatar.tsx), [Spectrum 2 Avatar source](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Avatar.tsx)); Elastic requires `name`, Cloudscape `ariaLabel` and PatternFly `alt`.

**Props**
- [strong] `src`, `name` (or `alt`), `size`, a shape (`square`, `shape`, `appearance`, `variant`), and optional `initials`, `color` and `presence`. A group takes `max` (Atlassian `maxCount`), a layout, `size`, a `label` and an overflow handler (`onMoreClick`, `renderSurplus`).

**Check**
- *Script:* the parity loop compares each variant's shape, size and initials with its frame (design-code-parity).
- *Judgement:* does the code show initials, not a broken image, when the photo fails?

**Sources.** Primer, Spectrum 2, Fluent, Atlassian, Cloudscape, Elastic, PatternFly and MUI source as linked.
