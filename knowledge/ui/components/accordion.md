# Accordion

An accordion stacks headed sections whose content the person opens and closes in place; a `details` element is its one-section form. This page owns both as components, in design, in Figma and in code: when to use them, how they open, their headers and their markup. What spans components stays in [`../patterns/disclosure.md`](../patterns/disclosure.md): show more and truncation, how deep disclosure goes, expandable table rows, and [tabs or an accordion on small screens](../patterns/disclosure.md#tabs-or-accordion-on-small-screens). Related: [tabs](tabs.md), [sidebars: nesting and expandable groups](../patterns/sidebars.md#nesting-and-expandable-groups), [navigation](../patterns/navigation.md).

```kb-facts
{
  "kind": "accordion",
  "parts": [
    {"part": "heading", "element": "h2, h3, h4, h5, h6", "role": "heading", "name": ["content"], "aria": [], "pseudo": [], "keys": [], "focus": []},
    {"part": "button", "element": "button", "role": "button", "name": ["content"], "aria": ["aria-expanded", "aria-controls", "aria-disabled"], "pseudo": [":hover", ":active", ":focus-visible", ":disabled"], "keys": ["Enter", "Space", "Tab", "Shift+Tab"], "focus": ["self"]},
    {"part": "panel", "element": null, "role": "region", "name": ["aria-labelledby"], "aria": ["aria-labelledby"], "pseudo": [], "keys": [], "focus": []}
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/accordion/", "https://www.w3.org/TR/html-aam-1.0/"]
}
```

## Overview

**Use when / don't use**
- [weak] An accordion for several independent sections of which most people need one or two; a page with headings when they read most of it ([accordions](#accordions)).
- [weak] A `details` for one section of help that only some people need ([details and summary](#details-and-summary)).

**Anatomy**
- [strong] A group of items, each a header and a panel; the header is a button inside a heading, holding the title and a chevron at its end. The APG, MUI (`AccordionSummary` with `expandIcon`, its heading an `h3` by default) and Carbon (`title`) build it so ([APG accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/), [MUI Accordion types](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Accordion/Accordion.d.ts), [Carbon AccordionItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/AccordionItem.tsx)).
- [required] The chevron's side is `Trailing` or `Leading`, never left or right; Carbon's `align` takes `'start' | 'end'` ([Carbon Accordion source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/Accordion.tsx); figma-standard rule 21).
- [required] The whole header is the button, with a focus ring (APG [accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/): "The title of each accordion header is contained in an element with role button"; WCAG 2.5.8 and 2.4.7; figma-standard rules 26 and 39).

## Accordions

**Use when / don't use**
- [weak] Several independent sections of which most people need one or two: FAQs, product details, reference sections, settings groups on a narrow screen. NN/g's [accordions on desktop](https://www.nngroup.com/articles/accordions-on-desktop/): use them "When users need only a few pieces of information on the page" and when sections are "independent and users are unlikely to need simultaneous access".
- [moderate] Not when people will read most of it. Carbon's [accordion](https://carbondesignsystem.com/components/accordion/usage/): "If a user is likely to read all of the content, then don't use an accordion as it adds the burden of an extra click; instead use a full scrolling page with normal headers."
- [moderate] Not for little content ([NN/g](https://www.nngroup.com/articles/accordions-on-desktop/): closed accordions make a short page "look mostly empty"), for deep hierarchies, for a series of questions (GOV.UK), or for anything everyone needs.
- [weak] Test the page without one first. GOV.UK's [accordion](https://design-system.service.gov.uk/components/accordion/): "Test your content without an accordion first", and prefer simplifying, splitting pages, headings on one page, or anchor links.

**How**
- [weak] **Accordion, tabs or a long page.** GOV.UK's decision: an accordion when the person needs more than one section at a time or there are many sections (they stack vertically); tabs when they switch quickly between few sections; one section of short, less important content is a `details`. A long page with headings and an `On this page` list when they read in order ([`navigation.md`](../patterns/navigation.md), *In-page navigation*).
- [moderate] **Start closed.** [Carbon](https://carbondesignsystem.com/components/accordion/usage/): "Accordions begin by default in the collapsed state with all content panels closed", which gives "a high level overview". NN/g's [accordions on mobile](https://www.nngroup.com/articles/mobile-accordions/) found an expanded first section hid the page's structure. Open a section at start only when evidence says most visitors need it, or when the address targets it.
- [strong] **Allow several open.** [Carbon](https://carbondesignsystem.com/components/accordion/usage/): "allowing for multiple sections to be open at once." [NN/g](https://www.nngroup.com/articles/accordions-on-desktop/): "Allow users to open or collapse multiple sections at a time"; auto-closing others stops people combining information. Exclusive groups (`details name`) only when sections are alternatives, such as one payment method at a time.
- [weak] **Expand all.** Offer `Show all sections` when there are many sections or people print; NN/g recommends it, and for printing to expand all.
- [strong] **Headings inside headings.** Each header is a button inside a heading whose level fits the page outline (W3C [accordion pattern](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/); GOV.UK uses `h2` and asks you to change the level to fit; [Carbon](https://carbondesignsystem.com/components/accordion/usage/): "Each title should be wrapped in a role heading"). Panels may contain sub-headings; never an accordion inside an accordion (GOV.UK).
- [weak] **Header text**: short, describes what will show, sentence case ([GOV.UK](https://design-system.service.gov.uk/components/accordion/): "Write the heading and summary line like any other button text"). A summary line only if needed, kept very short.
- [moderate] **Signifier**: a chevron or plus at the end of the header; [NN/g](https://www.nngroup.com/articles/accordions-on-desktop/) found "the caret and the plus work best"; Carbon puts it at the end so titles align with other text. Whole header clickable.
- [moderate] **Scrolling**: the page scrolls, never the panel ([Carbon](https://carbondesignsystem.com/components/accordion/usage/): "Content should not scroll inside of an individual panel"). Don't scroll the opened section to the top: NN/g saw users think a new page had loaded and press Back. For a long open panel on mobile, a sticky header lets people close it (NN/g's Amazon example).
- [weak] **State**: GOV.UK remembers open sections within the session; with JavaScript off, all content shows under headings (code-standard rule 20).
- [weak] **Empty sections**: [GOV.UK](https://design-system.service.gov.uk/components/accordion/) says "Do not disable sections"; remove the section, or explain inside it why it is empty.

**Cases**
- A product page with Description, Specifications, Delivery, Returns → an accordion, all closed, several may open; Delivery may start open if most visitors ask about it.
- An application-requirements page people read end to end → headings on one page with an `On this page` list (NN/g's university example).
- An FAQ of 30 questions → an accordion of questions with `Show all sections`, or grouped under headings with an accordion per group.
- An accordion inside an accordion for a course structure → one level of accordion with sub-headings inside panels, or a [tree view](tree-view.md) (Carbon) for real hierarchy.
- A section with no content for this user → remove it, or open to `No invoices yet` (GOV.UK). Note this differs from a filter option at zero, which design-standard rule 5 keeps visible and disabled.

**Accessibility**
- [required] 4.1.2 Name, Role, Value: each header button exposes `aria-expanded`; the [APG](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/) requires it: "The button element is the only element inside the heading element".
- [required] 1.3.1 Info and Relationships and 2.4.6 Headings and Labels: headers are real headings at the right level; markup is code-standard rule 1.
- [required] 2.1.1 Keyboard: Enter and Space toggle; every header is in the Tab sequence (W3C).
- [weak] The [APG](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/) makes `role="region"` on panels optional ("Optionally, each element that serves as a container for panel content has role region"), and advises against it when more than about six can be open at once, to avoid landmark proliferation.
- [required] Hidden panels are hidden from assistive technology too (code-standard rule 17).

**Build**
- [strong] Each header is a `button type="button"` with `aria-expanded` and `aria-controls`, the only child of a heading at the outline's level; Enter and Space toggle, every header is a tab stop ([APG accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/); the snippet is [HTML semantics: *Disclosure, dialogs and popovers*](../../code/html-semantics.md#disclosure-dialogs-and-popovers)).
- [weak] Panels use `hidden="until-found"`, so find-in-page and a fragment link open them; listen for `beforematch` to set `aria-expanded` ([accessibility: *Hidden content*](../../code/accessibility.md#hidden-content)).
- [required] The server renders headings and open panels; the script adds the buttons and hides panels when it starts, so no script reads as a headed page (code-standard rule 20).
- [weak] `role="region"` with `aria-labelledby` on panels only up to about six that can be open at once (APG).
- [required] Open state is styled from `[aria-expanded="true"]`, the chevron rotated by that selector; an `Expand all` button sets every header in one handler (code-standard rule 9).
- [weak] Open sections persist in `sessionStorage` keyed by panel `id`, read before first paint to avoid a jump; a targeted fragment wins.

**Check**
- *Script* could: for each `aria-expanded` header, assert it is a button inside a heading, toggles its panel, and the heading levels fit the outline; assert every panel's content is present with scripts off (code-standard rule 20); flag an accordion nested in another.
- *Judgement*: would most visitors open most sections? If so, it should be a page with headings.

**Sources.** The W3C allows single-open accordions; Carbon, NN/g and GOV.UK default to several open. NN/g's 2014 [desktop accordion article](https://www.nngroup.com/articles/accordions-complex-content/) argues long pages are often better on desktop.

## Details and summary

**Use when / don't use**
- [weak] One section of help or detail that only some people need, below the content it explains. GOV.UK's [details](https://design-system.service.gov.uk/components/details/): "Use the details component instead of tabs or an accordion if you only have 1 section of content."
- [weak] Not for information most people need: "Do not use the details component to hide information that the majority of your users will need" ([GOV.UK](https://design-system.service.gov.uk/components/details/)).
- [required] Not as a menu or popover unless it meets code-standard rule 19.

**How**
- [required] Native `details` and `summary` first: open state and keyboard come free, and content shows without scripts (code-standard rules 8 and 20).
- [weak] **Summary text**: short and descriptive, so people can tell if they need it ([GOV.UK](https://design-system.service.gov.uk/components/details/): "Make the link text short and descriptive"), such as `Help with nationality`. Never `More` or `Click here`.
- [moderate] **Signifier**: a triangle or chevron next to descriptive text. Primer's [progressive disclosure](https://primer.style/product/ui-patterns/progressive-disclosure/): "Pair progressive disclosure icons with descriptive text"; text-only toggles are discouraged. Apple's [disclosure controls](https://developer.apple.com/design/human-interface-guidelines/disclosure-controls): "Provide a descriptive label… like 'Advanced Options.'"
- [weak] **Visual weight**: less prominent than an accordion (GOV.UK), so reserve it for secondary help.
- [moderate] **Exclusive groups**: `details` elements sharing a `name` let only one open at a time (MDN [`details`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details)); use that only for true alternatives.
- [weak] **Advanced options**: Apple puts the controls people most use at the top level and hides advanced ones behind one disclosure ([Apple](https://developer.apple.com/design/human-interface-guidelines/disclosure-controls)): "Use no more than one disclosure button in a single view."

**Cases**
- A form question with a `Why we ask this` explanation → a `details` under the field.
- Four `details` stacked as a pseudo-accordion → use the accordion pattern, with headings.
- A `details` used as a dropdown menu that stays open after a click elsewhere → add click-outside and Escape, or use a popover (code-standard rule 19).
- An `Advanced settings` `details` holding the one setting most people change → move that setting out.

**Accessibility**
- [required] 4.1.2: `summary` is exposed as a button with expanded state natively. GOV.UK's research notes some voice-control users may need to call it a button, and some people avoid clicking because they expect it to navigate; descriptive text and a triangle help.
- [required] 2.4.6: the summary text describes what opens.

**Build**
- [required] Native `details` and `summary`: open state, keyboard and the expanded state come free; `open` is the state attribute to style from (`details[open] > summary::before`) ([HTML semantics: *Disclosure, dialogs and popovers*](../../code/html-semantics.md#disclosure-dialogs-and-popovers)).
- [moderate] A shared `name` makes an exclusive group with no script; use it only for alternatives.
- [weak] The marker is replaced by a drawn triangle on `summary` (`list-style: none`, plus `::-webkit-details-marker { display: none }`), kept beside the text (code-standard rule 22 for its colour).
- [required] Floating as a menu needs Escape and click-outside added, or a `popover` instead (code-standard rule 19; [accessibility: *Menus, menu buttons and toolbars*](../../code/accessibility.md#menus-menu-buttons-and-toolbars)).
- [required] Nothing interactive inside `summary` but its text; a link there competes with the toggle: Windows and Linux expose `summary` as a button (MSAA push button, UIA Button, ATK toggle button; [HTML-AAM `summary`](https://www.w3.org/TR/html-aam-1.0/#el-summary)), and axe's [nested-interactive](https://dequeuniversity.com/rules/axe/4.10/nested-interactive) flags it.

**Check**
- *Script*: code-standard rule 19 is checked in `tools/parity/pages.mjs` for floating `details`. Could: flag `summary` with fewer than two words or generic text; flag more than one advanced-options disclosure in a view.
- *Judgement*: would most people need what is inside?

**Sources.** GOV.UK styles the summary as a link; Primer and Apple pair an icon with text. GOV.UK's own research found that link styling makes some people expect navigation.

## In Figma

**Layers**
- [required] `Accordion` holds `Accordion item` parts in an `Items slot`, an item having an Open variant (figma-standard rules 9, 21 and 38).
- [required] Auto layout throughout; the item's layers are named for their role, `Header` holding `Title` and `Chevron`, then `Panel` (figma-standard rules 10 and 33).
- [required] The `Chevron` sits at the header's trailing end by auto layout. A library that also offers Carbon's start alignment draws the side as a `Chevron position` variant, `Trailing` first, then `Leading`, never `Left` or `Right` (figma-standard rules 1 and 21).
- [contested] **The chevron's side in the kits.** Carbon draws `Alignment` with `Start` and `End`, and Fluent 2 `Chevron` with `Before` and `After`, both logical. PatternFly draws `Caret position` with `Right` and `Left`, and Elastic `Arrow display` with `Left`, `Right` and `None` (the kits named, read 2026-12-22). figma-standard rule 21 departs from the physical names.
- [required] The panel's content is a slot, `Slot`, since a panel holds anything (figma-standard rules 21 and 38).
- [contested] **Whether the kits draw the group.** Carbon, PatternFly and USWDS draw a group set holding item instances, Carbon's eight of them rather than a slot. Fluent 2, Elastic and Cloudscape draw the item alone (the kits named, read 2026-12-22). The `Items slot` follows figma-standard rule 38.

**Properties**
- [required] `Title` is a text property, the `title` prop of Carbon (figma-standard rules 21 and 37).

**Variants and states**
- [strong] On the item, the axes run `Size → Chevron position → Open → Disabled → State`, each where the library draws it; `Open` is a True/False variant, a bare word, `False` first (figma-standard rules 1, 21 and 57); code holds it as a prop beside the states ([*Alignment with code*](#alignment-with-code)).
- [contested] **Open's name in the kits.** Carbon and Fluent 2 draw `Expanded`, Elastic `Expand` and USWDS `open`, each False/True. PatternFly and Cloudscape make it a `State` value, `Expanded` (the kits named, read 2026-12-22). figma-standard rule 57 departs from these names and from the `State` value: a False/True `Open`.
- [required] `State` is drawn on the header (figma-standard rules 4, 31 and 39).
- [contested] `Disabled`: MUI, Carbon and React Aria each offer it on an item; GOV.UK says "Do not disable sections" ([GOV.UK accordion](https://design-system.service.gov.uk/components/accordion/), [accordions](#accordions)). Where the library draws it, its pairings are figma-standard rule 2's. In the kits, Carbon and Fluent 2 draw it as a `State` value and Elastic as its own `Disabled` axis; PatternFly and USWDS draw none (the kits named, read 2026-12-22).
- [moderate] Each item owns its `Open`, so several can be open at once, as Carbon, NN/g and GOV.UK allow by default ([accordions](#accordions)); the parent cannot set the variant of what fills its slot (figma-standard rule 38).
- [required] Sizes, where the accordion has them, follow figma-standard rule 6; Carbon's takes `sm`, `md`, `lg`.
- [moderate] Two kits draw a `Size` axis: Carbon's `Large`, `Medium` and `Small`, and Fluent 2's `Extra large`, `Large`, `Medium` and `Small` (the kits named, read 2026-12-22).
- [strong] Three kits draw the item's framing as an option: Carbon's `Flush` False/True, PatternFly's `Type` (`Regular`, `Bordered`, `Large Bordered`) and USWDS's `type` (`default`, `bordered`) (the kits named, read 2026-12-22).

**Tokens**
- [required] `Open` binds its own tokens, as each state does under figma-standard rule 48.
- [strong] Kits bind the item to tokens: PatternFly its padding, radius and fill; USWDS its button's padding and background, through component tokens; Fluent 2 its radius (the kits named, read 2026-12-22).
- [required] Where the project has component tokens, they follow figma-standard rule 49, e.g. `Component/Accordion/Header/background-hover`.

**Check**
- *Script*: figma-components-audit runs the rules cited above on both sets.
- *Judgement*: does a closed accordion still show the page's structure at a glance?

**Sources.** The Carbon, Fluent 2, PatternFly, USWDS, Cloudscape and Elastic kits, read 2026-12-22 (Cloudscape's as `Expandable section`); the Codex kit was not read. MUI, Carbon and React Aria for Disabled (their open props are in *Alignment with code*); GOV.UK against Disabled. The panel is a slot by figma-standard rule 38.

## Alignment with code

**Structure**
- [contested] Libraries disagree on the parts. Two components, the header a `title` prop: Carbon's `Accordion` and `AccordionItem` ([Carbon AccordionItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/AccordionItem.tsx)). Compound parts: Radix's `Root`, `Item`, `Header`, `Trigger` and `Content` ([Radix Accordion source](https://github.com/radix-ui/primitives/blob/main/packages/react/accordion/src/accordion.tsx)), React Aria's `DisclosureGroup`, `Disclosure`, a `Heading` holding a `Button slot="trigger"`, and `DisclosurePanel` ([React Aria Disclosure source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Disclosure.tsx)), and MUI's `Accordion`, `AccordionSummary` and `AccordionDetails` ([MUI AccordionSummary types](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/AccordionSummary/AccordionSummary.d.ts)).
- [contested] Kits split on the two-component form whichever the code takes. Carbon, PatternFly and USWDS draw a group and an item, and Fluent 2, Elastic and Cloudscape the item alone (the kits named, read 2026-12-22). None draws the header or the panel as a set of its own; Carbon's connects `Accordion` and `AccordionItem` ([Carbon AccordionItem.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Accordion/AccordionItem.figma.ts)). `Header` and `Panel` here are layers of the item ([In Figma](#in-figma)), whichever parts the code splits them into.
- [required] A lone section needs no group: a `details` and its `summary`, whose only attributes are `open` and `name` ([HTML `details`](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element)).

**Mapping**
- [required] Each Figma axis maps to one attribute or prop, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | `Items slot` | the items, children of the group |
  | `Title` | the header button's text, inside the heading |
  | `Slot` | the panel's content |
  | `Size` | `size` |
  | `Chevron position=Trailing`, `Leading` | `chevron-position="trailing"` or `"leading"`, the chevron placed by flex order, so it mirrors |
  | `Open=True` | `aria-expanded="true"` and the panel shown; `open` on a `details` |
  | `Disabled=True` | `disabled` on the header button |
  | `State=Hover`, `Press` | `:hover`, `:active`, set by the browser |
  | `State=Focus` | `:focus-visible` |

**States**
- [required] Hover, Press and Focus on the header are set by interaction, never a prop: `:hover`, `:active` and `:focus-visible`, or React Aria's `data-hovered` and `data-focus-visible` (code-standard rule 9).
- [required] Open is set by code, and on a `details` by the browser too, which sets and removes `open` when the person toggles it ([HTML `details`](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element)); the prop is MUI's `expanded`, Carbon's `open`, React Aria's `isExpanded` ([React Aria Disclosure](https://react-aria.adobe.com/Disclosure)).
- [strong] Inside a group, the group can own Open: React Aria's `Disclosure` reads it from the group's `expandedKeys` ([React Aria Disclosure source](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Disclosure.tsx)), Radix's `Root` takes the open `value` with `type="single"` or `"multiple"` ([Radix Accordion source](https://github.com/radix-ui/primitives/blob/main/packages/react/accordion/src/accordion.tsx)), and HTML's `name` makes a set of `details` exclusive ([HTML `details`](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element)).
- [required] A `details` has no disabled state, so `Disabled=True` needs the button build ([HTML `details`](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element); [In code](#in-code)).
- [weak] Carbon draws an open disabled item closed (its active class needs `isOpen && !disabled`), and ignores `isFlush` with `align="start"` ([Carbon AccordionItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/AccordionItem.tsx), [Carbon Accordion source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/Accordion.tsx)), so no frame pairs `Open=True` with `Disabled=True` (figma-standard rule 2).
- [weak] Radix reaches an open item that cannot close: a single, non-collapsible accordion sets `aria-disabled` on its trigger ([Radix Accordion source](https://github.com/radix-ui/primitives/blob/main/packages/react/accordion/src/accordion.tsx)), drawn as Open.

**Differences**
- [weak] `Size` and `Chevron position` live on the item here, as in Carbon's kit, where code sets them once on the group: Carbon's `Accordion` takes `size`, `align` and `isFlush`, and its Code Connect reads them from the first item ([Carbon Accordion.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Accordion/Accordion.figma.ts)). The parent cannot set the variant of what fills its slot (figma-standard rule 38).
- [required] The chevron's side is a `chevron-position` attribute, not Carbon's `align`, which code-standard rule 10 bars as a presentational attribute; Carbon's kit names the axis `Alignment` with `Start` and `End`, this page `Chevron position` with `Leading` (figma-standard rule 21).
- [weak] Carbon's Code Connect still maps an `Alignment` value `Left` to `start`, a value its item no longer draws; only its skeleton sets keep `Left` and `Right` ([Carbon Accordion.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Accordion/Accordion.figma.ts); the Carbon kit, read 2026-12-22).
- [weak] Carbon's kit names Open `Expanded` and makes Disabled a `State` value; its Code Connect maps them to `open` and `disabled` ([Carbon AccordionItem.figma.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/react/code-connect/Accordion/AccordionItem.figma.ts)). figma-standard rule 57 keeps Open a False/True property, and this page draws `Disabled` apart from `State` ([In Figma](#in-figma)).

**Check**
- *Script*: the component contract lists every Figma axis and property of `Accordion` and `Accordion item` beside the props of the group and the item; a row in one with no partner in the other, and no line under *Differences*, is a finding (design-code-parity).
- *Judgement*: could a developer build every frame from the open state, `disabled` and the browser's states alone, and is there an open item that is hovered and focused?

**Sources.** Carbon, Radix, React Aria and MUI source and Code Connect files as linked, and the Carbon, Fluent 2, PatternFly, USWDS, Cloudscape and Elastic kits, read 2026-12-22, read for the parts, who owns Open and the combinations code cannot reach; the HTML standard for `details`, its `open` and its `name`.

## In code

**Element**
- [required] A `details` and `summary` for one section; for an accordion, each header a `button` with `aria-expanded` inside a heading, and a panel the script hides (code-standard rules 8 and 20; [accordions](#accordions), [details and summary](#details-and-summary)).

**Props**
- [strong] An item takes its title, its open state, controlled and uncontrolled, and `disabled`: MUI (`expanded`, `defaultExpanded`, `disabled`), Carbon (`open`, `title`, `disabled`) and React Aria (`isExpanded`, `defaultExpanded`, `isDisabled`) ([MUI Accordion types](https://github.com/mui/material-ui/blob/master/packages/mui-material/src/Accordion/Accordion.d.ts), [Carbon AccordionItem source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Accordion/AccordionItem.tsx), [React Aria Disclosure](https://react-aria.adobe.com/Disclosure)).
- [contested] Whether several may open: React Aria's group defaults `allowsMultipleExpanded` to false ([useDisclosureGroupState source](https://github.com/adobe/react-spectrum/blob/main/packages/react-stately/src/disclosure/useDisclosureGroupState.ts)); Carbon, NN/g and GOV.UK default to several open ([accordions](#accordions)).
- [moderate] The heading level is settable, since it must fit the page's outline: MUI's `heading` slot renders an `h3` unless told otherwise; GOV.UK asks for the level to fit ([accordions](#accordions)).

**Check**
- *Script*: the parity loop compares each item's variants with their frames (design-code-parity); the checks in each section above cover the markup.
- *Judgement*: with scripts off, does the page read as headed sections?

**Sources.** MUI, Carbon and React Aria for the props; React Aria against Carbon, NN/g and GOV.UK on several open; the toolkit's *Variants to attributes* for the mapping.
