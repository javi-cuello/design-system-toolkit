# Carousel

A carousel shows a set of slides one or a few at a time, with controls to move between them. Examples are a hero banner, a row of product cards or a gallery strip. This page owns it as a component, in design, in Figma and in code, in its three forms: basic, tabbed and grouped. The pause rule for anything that moves on its own stays in [design accessibility: motion](../design/accessibility.md#motion-and-vestibular-safety). A tab row that is not a slide picker stays in [tabs](tabs.md), and a card inside a slide in [card](card.md). Related: [pagination](../patterns/pagination.md), [button](button.md).

```kb-facts
{
  "kind": "carousel",
  "parts": [
    { "part": "carousel", "element": "section", "role": "region", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-roledescription"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "slides", "element": "div", "role": null, "name": [], "aria": ["aria-live", "aria-atomic"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "slide", "element": "div", "role": "group", "name": ["aria-label", "aria-labelledby"], "aria": ["aria-roledescription"], "pseudo": [], "keys": [], "focus": [] },
    { "part": "rotation-control", "element": "button", "role": "button", "name": ["content", "aria-label"], "aria": ["aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "previous-next", "element": "button", "role": "button", "name": ["content", "aria-label"], "aria": ["aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] },
    { "part": "picker-tablist", "element": null, "role": "tablist", "name": ["aria-labelledby", "aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": ["roving"] },
    { "part": "picker-tab", "element": "button", "role": "tab", "name": ["content", "aria-label"], "aria": ["aria-selected", "aria-controls"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["ArrowLeft", "ArrowRight", "Home", "End"], "focus": ["roving"] },
    { "part": "slide-tabpanel", "element": "div", "role": "tabpanel", "name": ["aria-labelledby"], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "picker-group", "element": "div", "role": "group", "name": ["aria-label"], "aria": [], "pseudo": [], "keys": [], "focus": [] },
    { "part": "picker-button", "element": "button", "role": "button", "name": ["aria-labelledby", "aria-label"], "aria": ["aria-disabled"], "pseudo": [":hover", ":active", ":focus-visible"], "keys": ["Enter", "Space"], "focus": ["self"] }
  ],
  "sources": ["https://www.w3.org/WAI/ARIA/apg/patterns/carousel/", "https://www.w3.org/WAI/ARIA/apg/patterns/carousel/examples/carousel-1-prev-next/", "https://www.w3.org/WAI/ARIA/apg/patterns/carousel/examples/carousel-2-tablist/", "https://www.w3.org/TR/wai-aria-1.2/"]
}
```

## Overview

**Use when / don't use**
- [moderate] Reach for something else first: a list, a grid of cards or a page of links shows every item at once. The Scottish Government says the carousel "is not included in the Scottish Government Design System or most other government design systems" ([Carousels](https://designsystem.gov.scot/styles/images/carousels)). NN/g warns that "people frequently overlook them, together with all or some of the content within them" ([Designing Effective Carousels](https://www.nngroup.com/articles/designing-effective-carousels/)). GOV.UK, USWDS, Carbon, Atlassian, Primer and Cloudscape list no carousel in their component indexes (read 2026-12-23).
- [moderate] Where one is kept, it holds peers of equal weight that the person browses, never the one thing they came for. Fluent 2 uses card carousels "to showcase individual items like products, team members, or testimonials" ([Fluent 2 carousel](https://fluent2.microsoft.design/components/web/react/core/carousel/usage)); NN/g advises "5 or fewer frames within the carousel" ([NN/g](https://www.nngroup.com/articles/designing-effective-carousels/)).

**Anatomy**
- [strong] A container, its slides, and the controls: previous and next, a slide picker, and a rotation control when it moves on its own. The APG names the Slide, the Rotation Control, the Next and Previous Slide Controls and the Slide Picker Controls ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)). Fluent's parts are `CarouselSlider`, `CarouselCard`, `CarouselButton`, `CarouselNav` and `CarouselAutoplayButton` ([Fluent source](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components)). Calcite draws arrows, pagination and an autoplay control ([Calcite carousel](https://developers.arcgis.com/calcite-design-system/components/carousel)).
- [weak] Material 3 draws only the container and its items, in large, medium and small sizes, and no buttons ([Material Android carousel](https://github.com/material-components/material-components-android/blob/master/docs/components/Carousel.md)).
- [required] Each control meets the target size and shows a focus ring ([design accessibility: target size](../design/accessibility.md#target-size); figma-standard rules 26 and 39; WCAG 2.5.8).

## Slides and controls

**Use when / don't use**
- [moderate] Show that more slides exist: a cut-off next slide, the arrows, or a picker. NN/g lists content "cutting off" at the edge as a cue ([NN/g](https://www.nngroup.com/articles/designing-effective-carousels/)); Material 3's multi-browse layout shows "at least one large, medium, and small carousel item" ([Material Android carousel](https://github.com/material-components/material-components-android/blob/master/docs/components/Carousel.md)).
- [weak] Keep the controls inside the carousel, near the slides they move ([NN/g](https://www.nngroup.com/articles/designing-effective-carousels/)).

**How**
- [strong] The container is a `region` or a `group` with `aria-roledescription="carousel"` and a name. The APG asks for it ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)); Fluent's root is `role="region"` ([Carousel](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components/Carousel)); Calcite's is a `group` with a role description ([carousel.tsx](https://raw.githubusercontent.com/Esri/calcite-design-system/dev/packages/components/src/components/carousel/carousel.tsx)).
- [moderate] The name does not contain the word "carousel", since the role description already says it ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)).
- [moderate] Each slide is a `group` with `aria-roledescription="slide"`, named by its title or, failing that, by its place: "3 of 10" ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)).
- [moderate] Activating previous, next or the rotation control leaves focus where it is, so the person can press it again ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)).
- [contested] **At the last slide.** The APG example's next button goes from the last slide to the first ([carousel-prev-next.js](https://www.w3.org/WAI/content-assets/wai-aria-practices/patterns/carousel/examples/js/carousel-prev-next.js)), and Calcite's arrow keys wrap ([carousel.tsx](https://raw.githubusercontent.com/Esri/calcite-design-system/dev/packages/components/src/components/carousel/carousel.tsx)). For a carousel that moves on its own, NN/g says "Don't stop at the last frame" ([NN/g](https://www.nngroup.com/articles/designing-effective-carousels/)). Fluent disables next at the end unless `circular` is set ([CarouselButton](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components/CarouselButton)). This page follows wrapping: the APG example and Calcite wrap by default, and Fluent offers it as an option.

**Cases**
- A hero banner of five promotions → a static grid of five links, or one promotion; most people see only the first.
- A product row that scrolls sideways → show part of the next card, and keep the focus ring unclipped ([design accessibility](../design/accessibility.md#focus-visibility)).
- A slide whose text sits on its image → the text meets contrast on every image, and the image has its alternative ([alternatives](../design/accessibility.md#alternatives-for-images-media-and-charts)).

**Accessibility**
- [required] 4.1.2: the container, each slide and each control expose a role and a name. 2.1.1: every control works from the keyboard. 2.4.3: the controls come before the slides in focus order ([focus order](../design/accessibility.md#focus-order-and-reading-order)). 1.4.10: the carousel reflows; Fluent 2 says "Carousels must reflow to accommodate the 400% zoom WCAG criteria" ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/carousel/usage); [zoom and reflow](../design/accessibility.md#zoom-reflow-and-text-spacing)).
- [required] Images in a slide follow [html-semantics: images and alt](../../code/html-semantics.md#images-and-alt); video follows [video, audio and captions](../../code/html-semantics.md#video-audio-and-captions).

**Build**
- [strong] Native `button` elements for the controls, with `aria-controls` naming the slides' container. The APG recommends native buttons ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)), and Fluent and Calcite render buttons with `aria-controls` (sources above).
  ```html
  <section aria-roledescription="carousel" aria-labelledby="news-h">
    <h2 id="news-h">Latest news</h2>
    <button aria-controls="news-slides">Stop slide rotation</button>
    <button aria-controls="news-slides" aria-label="Previous slide">‹</button>
    <button aria-controls="news-slides" aria-label="Next slide">›</button>
    <div id="news-slides" aria-live="off" aria-atomic="false">
      <div role="group" aria-roledescription="slide" aria-label="1 of 5">…</div>
    </div>
  </section>
  ```
- [moderate] Moving between slides uses CSS scroll snap, Baseline widely available since 2022 ([web-features: scroll snap](https://webstatus.dev/features/scroll-snap)); Material 3 snaps with `CarouselSnapHelper` ([Material Android carousel](https://github.com/material-components/material-components-android/blob/master/docs/components/Carousel.md)).
- [weak] CSS's own carousel parts, `::scroll-button()` and `::scroll-marker`, ship in Chromium only and are experimental ([MDN: CSS carousels](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Overflow/Carousels)); a fallback is needed.

**Check**
- *Script:* could check that the container has `aria-roledescription` and a name, each slide a name, and each control a name and `aria-controls`.
- *Judgement:* would a grid or a list show these items better?

**Sources:** the APG, Fluent 2, Calcite, Material 3, NN/g and the Scottish Government as linked. They agree on the parts; they split on wrapping at the end, where this page follows the APG example.

## Auto-rotation

**Use when / don't use**
- [moderate] Start still: Fluent's autoplay button starts off ([CarouselAutoplayButton](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components/CarouselAutoplayButton)), and Calcite's `autoplay` is false by default ([Calcite carousel](https://developers.arcgis.com/calcite-design-system/components/carousel)).
- [weak] NN/g says "Do not auto-forward on mobile devices" ([NN/g](https://www.nngroup.com/articles/designing-effective-carousels/)).

**How**
- [required] A carousel that moves on its own has a visible control to pause it; the rule is [design accessibility: motion](../design/accessibility.md#motion-and-vestibular-safety)'s (WCAG 2.2.2).
- [strong] Rotation stops when focus enters the carousel and while the pointer is over it. The APG pattern "Stops rotating when keyboard focus enters the carousel" and "whenever the mouse is hovering over the carousel" ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)). Fluent and Calcite pause on both ([CarouselViewport](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components/CarouselViewport); [carousel.tsx](https://raw.githubusercontent.com/Esri/calcite-design-system/dev/packages/components/src/components/carousel/carousel.tsx)).
- [contested] **After focus leaves.** The APG pattern says rotation "does not resume unless the user activates the rotation control" ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)). The APG example, Fluent and Calcite resume when focus and pointer leave (sources above). This page follows the APG pattern for focus: it is the pattern's own text, and a keyboard or screen-reader user who has reached the slides finds them moving again otherwise. A pointer pause lasts only while the pointer is over the carousel, where all four sources agree.
- [moderate] The rotation control comes first inside the carousel, before the slides ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)).
- [weak] Under reduced motion, rotation starts paused ([APG example](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/examples/carousel-1-prev-next/)); the media query is [accessibility in code: reduced motion](../../code/accessibility.md#reduced-motion-and-colour-scheme-in-code)'s.
- [weak] Each slide stays long enough to read it: NN/g uses "3 words per second as a guideline" ([NN/g](https://www.nngroup.com/articles/designing-effective-carousels/)). Fluent's interval defaults to 4000 ms and Calcite's to 6000 ms (sources above).

**Cases**
- A homepage banner that advances every three seconds → start it still, or give it a pause control first in the carousel.
- Rotation that restarts while a screen reader reads a slide → the live region is off while rotating (Build).

**Accessibility**
- [required] 2.2.2 Pause, Stop, Hide: movement that starts on its own and lasts over five seconds can be paused ([Understanding 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). The design item is [motion and vestibular safety](../design/accessibility.md#motion-and-vestibular-safety)'s.

**Build**
- [contested] **The rotation control's state.** The APG changes its label, "Stop slide rotation" or "Start slide rotation", and sets no `aria-pressed` ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)). Fluent's autoplay button is a toggle button with `aria-pressed` ([CarouselAutoplayButton](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components/CarouselAutoplayButton)). Both are valid toggles ([button](button.md)); this page follows the APG's changing label, which the carousel pattern itself specifies and which tells a sighted person what pressing will do.
- [moderate] The slides' container is a live region that is `off` while rotating and `polite` when still. The APG makes it optional, "Optionally, an element wrapping the set of slide elements has aria-atomic set to false and aria-live set to" those values ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)); its example uses one, "if automatic rotation is turned on, the live region is disabled" ([APG example](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/examples/carousel-1-prev-next/)). Calcite sets `aria-live` the same way ([carousel.tsx](https://raw.githubusercontent.com/Esri/calcite-design-system/dev/packages/components/src/components/carousel/carousel.tsx)). The live-region rules are [accessibility in code: live regions](../../code/accessibility.md#live-regions-and-status-messages)'s.

**Check**
- *Script:* could load the page, wait six seconds, focus the carousel, and assert the slide no longer changes.
- *Judgement:* does anything in the carousel need to move on its own?

**Sources:** WCAG 2.2.2's Understanding, the APG pattern and example, Fluent, Calcite and NN/g as linked. They agree on pausing on focus; they split on resuming and on the control's state.

## Picking a slide

**Use when / don't use**
- [weak] Pick from a few slides only; dots tell nothing of what each slide holds. NN/g: "Dots are a particularly poor cue on mobile devices" ([NN/g](https://www.nngroup.com/articles/designing-effective-carousels/)).

**How**
- [contested] **Tabs, buttons or no picker.** The APG's tabbed carousel makes the pickers `tab`s in a `tablist` and each slide a `tabpanel` ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)). Fluent's `CarouselNav` and Calcite's pagination do the same (sources above). The APG's grouped carousel uses buttons, "the least friendly for keyboard users" ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)). Material 3 draws no picker ([Material Android carousel](https://github.com/material-components/material-components-android/blob/master/docs/components/Carousel.md)). This page follows tabs where there is a picker: the APG ranks buttons below them, Fluent and Calcite agree, and a tablist takes one Tab stop (Cases).
- [moderate] A picker tab is named by the slide it shows ("Slide 3"), its tablist by what it does ("Choose slide to display"). The slide's `tabpanel` takes no `aria-roledescription` ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)). The APG example names its tabs `Slide 1` to `Slide 6` ([APG tabbed example](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/examples/carousel-2-tablist/)).
- [moderate] In the grouped form, the current slide's button carries `aria-disabled="true"`, not `disabled`, so it stays in the Tab sequence ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)).
- [weak] Fluent offers a strip of thumbnails as a picker, "Image preview", beside its steps ([Fluent 2](https://fluent2.microsoft.design/components/web/react/core/carousel/usage)).

**Cases**
- Ten dots under a hero → a tabbed picker with numbered names, or fewer slides.
- A picker of buttons where every dot is a Tab stop → tabs, which take one Tab stop ([composite widgets](../../code/accessibility.md#composite-widgets-and-roving-tabindex)).

**Accessibility**
- [required] 4.1.2 and 2.1.1: a tabbed picker follows the [tabs](tabs.md) keyboard and roles; a picker target meets 2.5.8 ([target size](../design/accessibility.md#target-size)).

**Build**
- [moderate] A tabbed picker is [tabs](tabs.md)' markup with the slides as panels; roving tabindex is [accessibility in code](../../code/accessibility.md#composite-widgets-and-roving-tabindex)'s. Fluent's `CarouselNavButton` sets `aria-selected` and `aria-controls` ([Fluent source](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components/CarouselNavButton)), as does Calcite ([carousel.tsx](https://raw.githubusercontent.com/Esri/calcite-design-system/dev/packages/components/src/components/carousel/carousel.tsx)).

**Check**
- *Script:* could check that each picker is a `tab` with `aria-selected` or a button with `aria-disabled` on the current one.
- *Judgement:* could the person tell what each slide holds before picking it?

**Sources:** the APG pattern and tabbed example, Fluent, Calcite, Material 3 and NN/g as linked. They split on tabs, buttons or no picker.

## In Figma

**Layers**
- [required] Auto layout throughout: the slides in a row, the controls in their own frame; text hugs vertically (figma-standard rule 33).
- [required] Layers are named for their role in the code's words, the same in every variant: `Slides`, `Slide`, `Previous`, `Next`, `Picker`, `Rotation` (figma-standard rule 10).
- [contested] **Controls drawn or not.** Fluent 2 draws `.CarouselNav` with `ChevronLeft`, `.Carousel steps` and `ChevronRight`, and a `.Carousel play control` (the Fluent 2 kit, read 2026-12-22). Material 3 draws only `Item-1` to `Item-4` (the Material 3 kit, read 2026-12-22). This page follows Fluent 2: the code's carousel has buttons (*Slides and controls*, Build), and Figma draws what the code renders.
- [weak] A slide's content is an instance swap, so one carousel holds cards, images or anything else: Material 3 swaps `Item 1` to `Item 5` (the Material 3 kit, read 2026-12-22).

**Properties**
- [required] Text and swaps are properties; a boolean sits directly above the layer it shows (figma-standard rules 5, 21 and 37).
- [contested] **Layout axis.** Material 3's `Layout` holds item-size strategies: `Hero`, `Center-aligned hero`, `Multi-browse`, `Uncontained` and `Multi-aspect ratio` (the Material 3 kit, read 2026-12-22). Fluent 2's `Layout` places the controls `Over content` or `Outside content` (the Fluent 2 kit, read 2026-12-22). This page follows neither name: the axis takes the name and values of the project's code prop (figma-standard rule 56).
- [weak] The picker's kind is an axis: Fluent 2's `Nav Type` is `Steps` or `Image preview` (the Fluent 2 kit, read 2026-12-22).

**Variants and states**
- [required] Axes, their values and order follow figma-standard rules 1 to 4, 21, 31 and 57; each control's `State` is drawn on the control's own component.
- [weak] The rotation control is a component with a `Pause` and a `Play` value: Fluent 2's `.Carousel play control` `State` (the Fluent 2 kit, read 2026-12-22).
- [weak] A picker step is `Active` or `Inactive`, each in `Rest`, `Hover` and `Pressed`, with a focus boolean (the Fluent 2 kit, read 2026-12-22).

**Tokens**
- [required] Bindings follow figma-standard rules 24, 28 and 29; the gap between slides is a spacing token.
- [required] The controls and the current picker meet WCAG 1.4.11 against what is under them, image slides included; text meets figma-standard rule 32.
- [required] State tokens follow figma-standard rule 48; component tokens follow figma-standard rule 49 (`Component/Carousel/…`).

**Check**
- *Script*: figma-components-audit runs the rules cited above; each control's box is measured against figma-standard rule 26.
- *Judgement*: could a designer draw a still carousel and a rotating one, with its pause control, without detaching?

**Sources.** The Material 3 and Fluent 2 kits, read 2026-12-22. The Atlassian, Carbon, PatternFly, Cloudscape, Primer, Elastic, Codex and USWDS kits hold no carousel page; pages were searched by name only.

## Alignment with code

**Structure**
- [strong] One carousel component holds its slides and controls; the parts are not placed alone. Fluent splits them into `CarouselSlider`, `CarouselCard`, `CarouselNav` and `CarouselButton` inside `Carousel` ([Fluent source](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-carousel/library/src/components)); Calcite nests `calcite-carousel-item` ([Calcite carousel](https://developers.arcgis.com/calcite-design-system/components/carousel)); Material 3 nests items in one `Carousel` ([Compose Carousel.kt](https://raw.githubusercontent.com/androidx/androidx/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/carousel/Carousel.kt)).

**Mapping**
- [required] Each Figma property maps to one prop or attribute, recorded once (code-standard rules 9 and 10; [figma-handoff: *Variants to attributes*](../../code/figma-handoff.md#variants-to-attributes)):

  | Figma | Code |
  |---|---|
  | slide swaps | the slides, children of the slides' container |
  | picker kind (`Nav Type`) | the picker the code renders: tabs, buttons or thumbnails |
  | rotation control `Pause`, `Play` | the rotating state; the button's label or `aria-pressed` (*Auto-rotation*, Build) |
  | `State=Hover`, `Press` | `:hover`, `:active` on each button |
  | `State=Focus` | `:focus-visible` on each button |
  | current picker step | `aria-selected="true"` on the tab, or `aria-disabled="true"` on the button |

**States**
- [required] Hover, Press and Focus belong to each control, set by the browser; no prop sets them, so each needs its frame (code-standard rule 9).
- [moderate] Which slide shows is a value set by code: Fluent's `activeIndex` and Calcite's selected item (sources above). A frame draws one representative slide.

**Differences**
- [contested] Material 3's `Layout` values are item-size strategies its code names as layouts (multi-browse, uncontained, hero, full-screen; [Material Android carousel](https://github.com/material-components/material-components-android/blob/master/docs/components/Carousel.md)). Fluent's `Layout` is where the controls sit (the Fluent 2 kit, read 2026-12-22). As in *In Figma*, the project's code prop decides which meaning the axis carries.
- [weak] Material 3's Compose carousel gives its container a carousel role of Compose's own and has no buttons; swipe and scroll move it ([Compose Carousel.kt](https://raw.githubusercontent.com/androidx/androidx/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/carousel/Carousel.kt)).

**Check**
- *Script*: the component contract lists the carousel's axes beside its props; a Figma value with no prop is a finding unless *Differences* names it (design-code-parity).
- *Judgement*: could a developer build every frame from the slides, the current index and the rotating state?

**Sources.** The Material 3 and Fluent 2 kits, read 2026-12-22; Fluent, Calcite and Material 3 sources as linked. They agree on one component; they split on what `Layout` means.

## In code

**Element**
- [strong] A `section` or `div` container, a slides container, and native `button`s for every control; the markup is [*Slides and controls*](#slides-and-controls)'s Build (code-standard rule 8; [APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/); Fluent and Calcite as linked there).
- [weak] HTML has no carousel element; CSS carousels are experimental ([MDN: CSS carousels](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Overflow/Carousels)).

**Props**
- [moderate] The current index with a change event, an autoplay switch and its interval: Fluent's `activeIndex`, `onActiveIndexChange` and `autoplayInterval`, and Calcite's `autoplay` and `autoplayDuration` (sources above).
- [moderate] A label the container requires: Calcite's `label` ([Calcite carousel](https://developers.arcgis.com/calcite-design-system/components/carousel)); the APG's name on the container ([APG carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)).
- [weak] Whether it wraps at the end: Fluent's `circular` (source above).

**Check**
- *Script*: a test could press next on the last slide, focus the carousel while rotating, and assert the live region's value.
- *Judgement*: does the autoplay switch default to off?

**Sources.** Fluent, Calcite, MDN and the APG as linked; they agree on buttons and an index; they split on wrapping.
