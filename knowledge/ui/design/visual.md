# Visual fundamentals

How an interface looks: layout, space, type (for UI and for long-form content), colour, theme, surface levels, emphasis, density, a dense tool's chrome, depth and shape, materials, icons, imagery, motion, charts and tables, the states of controls, and reuse of the system. Each section is what an agent applies when it builds a page or a frame, and what it asks when it audits one. It serves design-standard's Visual area and two of its rules: design-standard rule 7 (a heading sits with what it introduces) and design-standard rule 9 (a control's own marks keep its inset). The principles it answers to most often are *Consistent, not uniform*, *As little as possible, and no simpler* and *For everyone, in any context*. Every claim links its public source. What is not a cited rule here is guidance, raised as a recommendation, never cited as a rule. How the code implements each decision is code-standard's; how a Figma component is built is figma-standard's.

---

## Layout and grid

**What good looks like**
- [strong] One page grid: a capped content width, a gutter either side, one element that centres it.
- [strong] A few breakpoints used as a ruler, chosen where the layout changes, never per device.
- [moderate] Prose sits in a narrower column than tables and dashboards.
- [required] The page meets [WCAG 1.4.10 Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).

**How**
- [weak] Start with one column and add columns only when the content earns them. [GOV.UK layout](https://design-system.service.gov.uk/styles/layout/): "Design for small screens first, starting with a single-column layout", and for different screen sizes "rather than specific devices". Its default maximum page width is 1020px; its default reading column is two-thirds.
- [moderate] Breakpoints: [Primer](https://primer.style/foundations/layout) lists 320, 544, 768, 1012, 1280 and 1400px and calls them "a unit in a ruler"; [Carbon's 2x grid](https://carbondesignsystem.com/elements/2x-grid/overview/) uses 320, 672, 1056, 1312 and 1584px on an 8px unit with a 32px gutter. Take the project's set; with none, intrinsic sizing first and a breakpoint only where something breaks ([responsive layout in code](../../code/responsive.md)).
- [weak] Draw responsive frames at the narrowest supported width and one wide width at least; a design drawn at 1440px only has not decided anything about small screens.
- [required] Content that appears and disappears follows design-standard rule 2.

Shared edges across a page are [*Alignment and shared edges*](#alignment-and-shared-edges).

**Cases**
- A docs page sets prose at the full 1280px container → cap the prose column (two-thirds, or a `ch` measure); tables and code may run wider. Long lines are the reading problem in *Typography*.
- A dashboard drawn only at 1440px → ask for or draw the 320px frame before building; the order of panels on one column is a design decision, and code keeps it (code-standard rule 2).
- A sidebar and content are positioned with different max widths per section → one container owns the width (code-standard rules 3, 11 and 46).
- A table is wider than the phone → it may scroll inside its own box; the page may not (WCAG 1.4.10 excepts data tables that need two dimensions).
- A designer adds a breakpoint at 834px `for iPad` → reject it unless the layout changes there; use the project's ruler.

**Accessibility**
- [required] [1.4.10 Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) (AA) applies to every layout.
- [required] [1.4.4 Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) (AA): fixed heights around text fail it.
- [required] Implementation: code-standard rules 2, 3, 11, 46 and 54.

**Build**
- [required] The page grid follows code-standard rules 3, 11 and 46.
- [required] Breakpoints are written per code-standard rule 54; a visual reorder is held to code-standard rule 2.
- [weak] Detail: [responsive: intrinsic layout first](../../code/responsive.md#intrinsic-layout-first), [one page grid and one container element](../../code/responsive.md#one-page-grid-and-one-container-element) and [breakpoints](../../code/responsive.md#breakpoints).

**Check**
- *Script:* could measure horizontal page scroll at 320px, the content width against the project's cap, and breakpoint values in the stylesheet against the documented set.
- *Judgement:* does each column hold content that belongs side by side, and does the one-column order still tell the story?

**Sources:** GOV.UK, Primer and Carbon above. They disagree on breakpoint values; Primer's ruler and the project's set apply, and otherwise none until the layout needs one ([responsive layout in code](../../code/responsive.md)).

---

## Spacing scale and proximity

**What good looks like**
- [required] Every gap, padding and margin is held to code-standard rule 22, its tokens drawn from one spacing scale.
- [moderate] Gap size says relatedness: the tighter the gap, the closer the relationship.
- [required] Headings follow design-standard rule 7.
- [weak] Siblings of one kind share one gap, so the page has a rhythm.

**How**
- [moderate] One scale on a 4 or 8 base. [Carbon](https://carbondesignsystem.com/elements/spacing/overview/): 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160px, and "deviating from the spacing scales should be avoided whenever possible". [Atlassian](https://atlassian.design/foundations/spacing) builds on 8px and says "Group related items close together".
- [weak] Order the gaps by level before choosing values: inside a control < between items in a group < heading to its content < between groups < between sections. Each step up is a visibly larger value on the scale.
- [required] Space around a heading follows design-standard rule 7: a heading as far from its text as from the next block belongs to neither.
- [strong] A scale guarantees only that values exist. The bug in design-standard rule 7's evidence had every value on the scale: one shared 24px gap for heading, line and table. Check the relation as well as the value.

**Cases**
- A report section uses one `* + *` gap for heading, intro and table → give heading-to-intro the smaller step (design-standard rule 7); the intro then reads as the heading's and the table as the next block.
- A card has 16px padding and 16px between cards → the cards read as one surface; widen the gap between cards or narrow the padding so containment wins.
- A form puts the same gap between a label and its field as between fields → the label floats; label-to-field is the tightest gap in the form.
- A designer types 18px because 16 looked tight and 24 loose → use a scale value and adjust the neighbouring gaps instead; an off-scale value is a finding (code-standard rule 22; figma-standard rule 29 in a component).
- A list of filter chips sits 24px under its heading and 8px above the results → the chips read as part of the results; move them closer to the heading or set the gap to the results larger.

**Accessibility**
- [required] [1.4.12 Text Spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) (AA) applies to every text box: boxes around text grow with it.
- [weak] Proximity is also how screen magnifier users, who see a small part at a time, tell what belongs together.

**Build**
- [required] Spacing values follow code-standard rule 22; `gap` on the flex or grid parent, not margins on children.
- [required] The heading-to-content gap (design-standard rule 7) is set by the parent, never per instance. Detail: [tokens: three tiers](../../code/tokens.md#three-tiers) and [figma handoff: auto layout to flex and grid](../../code/figma-handoff.md#auto-layout-to-flex-and-grid).
- [strong] Spacing as tokens (primitive naming, padding, gap and page roles, control height, platforms, Figma scopes, audit and migration): [tokens: spacing tokens](../../code/tokens.md#spacing-tokens); control height's tier and Figma binding: [tokens: height tokens](../../code/tokens.md#height-tokens).

**Check**
- *Script:* could compare computed gaps with the scale, and for each heading assert space above > space below and heading-to-first-child < gap between sibling sections (a relational check proven so far on one docs site only). On Figma, auto-layout gaps and padding against the spacing variables.
- *Judgement:* does each gap say the right relationship; would a reader group these things the way the content does?

**Sources:** Carbon, Atlassian, and [Laws of UX, proximity](https://lawsofux.com/law-of-proximity/) (commentary). They agree; Carbon allows exceptions; in code an off-scale value carries its written reason (code-standard rule 22).

---

## Alignment and shared edges

How many edges a page has, what lines up across its regions, and where optical correction lives. Spacing between things is [*Spacing scale and proximity*](#spacing-scale-and-proximity); grouping is [*Grouping*](#grouping-proximity-similarity-common-region-and-figure-ground).

**What good looks like**
- [strong] **Things line up on a few shared edges, and an indent means hierarchy.** Apple: "Align elements to make them easier to scan, and use indentation to convey hierarchy", and "People assume that aligned items are related to each other" ([Apple HIG layout](https://developer.apple.com/design/human-interface-guidelines/layout)); Carbon: "ensure the overall layout has visible key lines: vertical and horizontal lines on which multiple objects align" ([Carbon 2x grid overview](https://carbondesignsystem.com/elements/2x-grid/overview/)); NN/g: "the right-aligned labels make it more difficult to scan the form", against the single edge of top labels ([NN/g form white space](https://www.nngroup.com/articles/form-design-white-space/)); Material: "Leading elements like thumbnails, avatars, or icons should always be aligned" ([Material spacing](https://m3.material.io/foundations/layout/understanding-layout/spacing)).
- [weak] **Text inside a container lines up with text outside it.** Carbon: "the container, not the type, hangs 16px into the gutter. This allows headings and copy outside of containers to align with the copy within containers and components", and "Do not hang type into the gutter under any circumstances" ([Carbon 2x grid usage](https://carbondesignsystem.com/elements/2x-grid/usage/)).
- [weak] **The edges hold from page to page.** Carbon: "common geometries and key alignments are especially important across pages, not just down the scroll" (Carbon 2x grid usage).

**How**
- [weak] **Align type to the edge of the box's padding,** not to the box: Carbon, "Always align type to the edge of box padding. Note, some design tools add padding to text boxes by default; check text box padding and remove it if necessary" (Carbon 2x grid overview).
- [moderate] **Optical correction is drawn into the icon's own box,** so layout aligns boxes geometrically. Apple: "When you create an asset that includes your adjustments as padding … you can optically center the icon by geometrically centering the asset" ([Apple HIG icons](https://developer.apple.com/design/human-interface-guidelines/icons)); Material: "Icon content is limited to the 20dp x 20dp live area, with 2dp of padding", and "If additional visual weight is needed, content may extend into the padding" ([Material 2 system icons, archived](https://web.archive.org/web/2019id_/https://material.io/design/iconography/system-icons.html)).
- [contested] **An icon beside text: centred, or on the text.** Carbon: "When used next to text, icons should be center-aligned", "Don't baseline-align icons to the text" ([Carbon icons usage](https://carbondesignsystem.com/elements/icons/usage/)); Primer sets inline Octicons at `vertical-align: text-bottom` ([Primer CSS octicons](https://cdn.jsdelivr.net/npm/@primer/css@21.5.1/base/octicons.scss)) and centres them inside buttons, `align-items: center` ([Primer ButtonBase CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/Button/ButtonBase.module.css)); Apple sizes symbols to the type: "The scales are defined relative to the cap height of the San Francisco system font" ([Apple HIG SF Symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols)). The project decides, once.
- [moderate] **Header actions line up with the title's first line,** not the middle of a wrapped title: Primer gives each header action `height: calc(var(--title-line-height) * 1em)` in a title area set to `align-items: flex-start` ([Primer PageHeader CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageHeader/PageHeader.module.css)); Atlassian's title wrapper is `align-items:flex-start` ([`@atlaskit/page-header` 13.3.4](https://cdn.jsdelivr.net/npm/@atlaskit/page-header@13.3.4/dist/es2019/PageHeader/)).

**Cases**
- The brand, the navigation and the content start at three different x positions, and the header's last control ends past the content's right edge → one leading and one trailing edge for masthead and content, from the page container ([*Layout and grid*](#layout-and-grid)).
- Switching between two views moves the title and the view switch itself → both views share the container, so the control just clicked stays put (Carbon 2x grid usage).
- List rows start 8px in from the title and the table because a hover fill needs padding → let the fill hang out past the edge and keep the text on it, as Carbon hangs containers (above).
- A ghost button's box meets the content edge but its label sits inset by its padding, beside a filled button whose box ends at the same edge → boxes align; whether a quiet button hangs its padding so its label meets the edge is the project's call, made once.
- At a phone width a wrapped row's first glyph sits at 28px against the title's 16 → wrapped rows start on the same edge as the title.

**Accessibility**
- [weak] Screen-magnifier users follow one edge down the page; a block that starts elsewhere can be missed (as [forms: *Form structure*](../patterns/forms.md#form-structure) quotes Atlassian).

Reflow (1.4.10) is [*Layout and grid*](#layout-and-grid)'s.

**Build**
- [required] Edges follow code-standard rules 3 and 11.
- [weak] Detail: [responsive: one page grid and one container element](../../code/responsive.md#one-page-grid-and-one-container-element).

**Check**
- *Script:* could collect the left x of the first text or ink of every block in the main column (header, tabs, filters, table first column, form labels), cluster within 2px, and flag each cluster beyond the page's declared edges that is not an indent step; assert a header action's centre lies within the title's first line box.
- *Judgement:* does every edge that differs from its neighbours say something a reader would see (an indent, a new region)? Across views of one page, do the title and the view switch stay put (a weak item, so a look, not a gate)?

**Sources:** Apple (HIG layout, icons and SF Symbols, read as JSON), Carbon (2x grid, icons, forms), Material 2 (archived), Primer (CSS source), Atlassian (`@atlaskit/page-header` source) and NN/g. Silent: no NN/g article on alignment; no Material text on an icon against text; no source on baseline alignment across a row of mixed sizes.

---

## Grouping: proximity, similarity, common region and figure-ground

The perception findings behind grouping, each turned into something a script can measure. The spacing scale and the heading rule are [*Spacing scale and proximity*](#spacing-scale-and-proximity); alignment is [*Alignment and shared edges*](#alignment-and-shared-edges).

**What good looks like**
- [strong] **Grouping follows relative distance.** Wertheimer: "grouping is most natural which involves the smallest interval" ([Wertheimer 1923, translated](http://psychclassics.yorku.ca/Wertheimer/Forms/forms.htm)); Kubovy, Holcombe and Wagemans: grouping strength "approximates a decreasing exponential function of the relative distance", "robust under transformations of scale" ([Kubovy et al. 1998](https://pubmed.ncbi.nlm.nih.gov/9520318/)); NN/g: proximity "can overpower competing visual cues such as similarity of color or shape" ([NN/g proximity](https://www.nngroup.com/articles/gestalt-proximity/)).
- [strong] **What looks alike is read as alike.** Wertheimer: "the tendency of like parts to band together" (Wertheimer 1923); NN/g: "Same-color buttons will be perceived as sharing the same level of importance", and the link colour "should be reserved only for interactive text" ([NN/g similarity](https://www.nngroup.com/articles/gestalt-similarity/)); Material: "Similar elements should have the same spacing and sizing" ([Material spacing](https://m3.material.io/foundations/layout/understanding-layout/spacing)).
- [moderate] **A boundary groups more strongly than space.** Palmer: common region is "capable of overcoming the effects of other powerful grouping factors such as proximity and similarity" ([Palmer 1992](https://pubmed.ncbi.nlm.nih.gov/1516361/)); NN/g: it "can overpower other grouping principles such as proximity or similarity" ([NN/g common region](https://www.nngroup.com/articles/common-region/)).
- [moderate] **One continuous fill, or a line, makes one unit.** Palmer and Rock: "closed regions of homogeneous properties … tend to be perceived initially as single units", even "when opposed by powerful grouping principles such as proximity and similarity" ([Palmer and Rock 1994](https://pubmed.ncbi.nlm.nih.gov/24203413/)); NN/g: connectedness "is strong enough to overrule small differences between the items" ([NN/g visual design glossary](https://www.nngroup.com/articles/visual-design-cheat-sheet/)).

**How**
- [weak] **Make the gap between groups clearly larger than any gap inside them.** In dot lattices, "If the ratio of the longer to the shorter vector is larger than about 1.5, grouping along that orientation is almost never seen" ([Wagemans et al. 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3482144/)); that is a lab threshold for dots, not a UI rule, so a ratio of 1.5 is a floor to measure against, not a target.
- [weak] **Space first, a boundary only when space cannot carry the group.** NN/g: "When possible, using whitespace alone to create clear groupings reduces the visual complexity", asking "Can I communicate this grouping by simply adding or removing whitespace?"; full-width bordered bands "can create false floors" (NN/g common region).
- [weak] **Different jobs look different.** NN/g: "Avoid using the same or very similarly shaped icons to represent different categories" (NN/g similarity).
- [weak] **Figure stands apart from ground.** The classic cues are "convexity, symmetry, small area", and surroundedness, or enclosure (Wagemans et al. 2012); a surface's own level is [*Surfaces and elevation levels*](#surfaces-and-elevation-levels), and a fill meant to mark a region must clear the contrast that item sets.

**Cases**
- Title to tabs, tabs to filter and filter to table are all 32px, though the filter narrows the tab → the filter sits closer to the tab it narrows than to the title; the ratio check (below) catches the flat run.
- Summary tiles sit 32px above the first section while sections are 64px apart → the tiles read as part of the first section; give the tiles the section gap.
- The page header is 64px above the first day and days are 33px apart, while a heading is closer to its content (design-standard rule 7) → fine; the inverted case is a day heading farther from its rows than from the previous day.
- A legend's line box overlaps the description under it by 4px → two text boxes never intersect; the line height or the gap is wrong.
- A destructive action is red at rest on one page, muted on another and hidden in a menu on a third → one treatment for one role across pages (similarity; [*Consistency and reuse of the system*](#consistency-and-reuse-of-the-system)).
- A weekend shading that measures 1.07:1 in light and 1.03:1 in dark → a fill that marks a region is visible in both themes; measure it in each ([*Theming and dark mode*](#theming-and-dark-mode)).
- Every project dot is the same colour because a new project takes the first swatch → a colour that is meant to tell items apart differs between them; give each new item the next unused swatch.

**Accessibility**
- [required] [1.3.1](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html): a visible group is a `fieldset`, a list or a heading over a section, never space alone.
- [required] [1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) applies to a boundary or fill that is the only thing showing a group or a state; a decorative one need not meet it.

**Build**
- [required] Groups are elements with their own `gap`; the parent sets the larger gap between them (code-standard rule 22, *Spacing scale and proximity*'s Build).

**Check**
- *Script:* could assert no two text boxes intersect; for each component role (button variant, row, chip), assert one fill, type style and radius across pages; assert the link and accent colour appear only on interactive nodes. It could also report, without gating, each container's ratio of the gap to its sibling over its largest inner gap, and bordered containers or full-width bands, for the judgement below.
- *Judgement:* blur the screenshot by 5 to 10px, as NN/g's visual-hierarchy test does: do the blobs match the groups the content has ([NN/g visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/))?

**Sources:** Wertheimer (1923, translated), Kubovy et al. (1998), Palmer (1992), Palmer and Rock (1994) and Wagemans et al. (2012), read as abstracts or the open text; NN/g's proximity, similarity, common region and glossary articles. Continuity ("The Factor of Direction", Wertheimer) has no UI rule beyond alignment, so it lives there. Silent: no design system turns these into numbers.

---

## Composition of an app page: header, content and the first focal point

How the page header and the content form one page, and where the eye lands first. What gets the emphasis is [*Emphasis and the attention budget*](#emphasis-and-the-attention-budget) and [ux: *Attention hierarchy across a page*](ux.md#attention-hierarchy-across-a-page); an object header over a tool layout is [sidebars](../patterns/sidebars.md).

**What good looks like**
- [moderate] **The eye starts at the top and the leading side, so the title goes there.** Apple: "place the most important items near the top and leading side of the window or display" ([Apple HIG layout](https://developer.apple.com/design/human-interface-guidelines/layout)); NN/g: "Web users spend 80% of their time viewing the left half of the page", though "the very leftmost area should be reserved for navigation" ([NN/g horizontal attention](https://www.nngroup.com/articles/horizontal-attention-leans-left/)), and "More than 65% of the viewing time above the fold was concentrated in the top half of the viewport" ([NN/g scrolling and attention](https://www.nngroup.com/articles/scrolling-and-attention/)).
- [strong] **The title leads the header row, page actions sit at its trailing end.** Polaris's header puts its actions after the title, `slot3: actionMenuMarkup, slot4: primaryActionMarkup` ([Polaris Page header source](https://raw.githubusercontent.com/Shopify/polaris/main/polaris-react/src/components/Page/components/Header/Header.tsx)); Atlassian pushes its actions to the end with `margin-inline-start:auto` ([`@atlaskit/page-header` 13.3.4](https://cdn.jsdelivr.net/npm/@atlaskit/page-header@13.3.4/dist/es2019/PageHeader/)); Primer's header grid is `'leading-action breadcrumbs title-area trailing-action actions'` ([Primer PageHeader CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageHeader/PageHeader.module.css)).
- [weak] **The primary action last among them.** Polaris's slot order puts the primary after the action menu (Polaris Page header source).
- [moderate] **One page header per page, with a title that says what the page is.** Polaris: "Always provide a title that describes the current page" ([Polaris page](https://shopify.dev/docs/api/app-home/polaris-web-components/layout-and-structure/page)); Atlassian: don't "Use multiple page headers in one page" ([Atlassian page header](https://atlassian.design/components/page-header/usage)).

**How**
- [moderate] **Search, filters and tabs sit in a band under the title row.** Atlassian's header "can be optionally combined with breadcrumbs buttons, search, and filters", its bottom bar `margin-block-start:var(--ds-space-200,1pc)` below the title (`@atlaskit/page-header` 13.3.4, Atlassian page header); Primer puts the description and then the contextual navigation as full-width rows under the title row (Primer PageHeader CSS).
- [weak] **Page actions in the header only when they act on the whole page.** Polaris: "Include page actions in the header only if they are relevant to the entire page" (Polaris page).
- [weak] **Space between title and actions.** Atlassian keeps at least 32px, `padding-inline-start:var(--ds-space-400,2pc)`, and does not wrap its actions, `white-space:nowrap` (`@atlaskit/page-header` 13.3.4).
- [weak] **In the app's own header, local things lead and global things trail.** Carbon: "left-to-right translates to product-to-global", and its global icons are "aligned to the right of the header with no gaps between icons" ([Carbon UI shell header](https://carbondesignsystem.com/components/UI-shell-header/usage/)). Global controls are quiet; they are not the page's focal point.
- [weak] **Few contrasts, few big things.** NN/g: "no more than 3 contrast variations for complex designs", and "Limit how many elements are big to a maximum of 2" ([NN/g visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)). How many type sizes is [*Typography*](#typography)'s.
- [weak] **Balance is visual signal spread, not symmetry.** NN/g: balance "occurs when there is an equally distributed (but not necessarily symmetrical) amount of visual signal on both sides of an imaginary axis", and "The area taken by the design element matters" ([NN/g principles of visual design](https://www.nngroup.com/articles/principles-visual-design/)). Its examples are editorial pages; an app page leans to the leading side by design (above).

A form page's width is [*Content width and white space*](#content-width-and-white-space); its column, sections and gaps are [forms: *Layout of a one-page form*](../patterns/forms.md#layout-of-a-one-page-form-sections-spacing-and-width); its leading edge is the title's ([*Alignment and shared edges*](#alignment-and-shared-edges)).

**Cases**
- The primary action is an outline button while the default filter value carries the accent → the page's one accent goes to its primary action; a filter at its default is quiet ([*Emphasis and the attention budget*](#emphasis-and-the-attention-budget)).
- The theme switch in the masthead is the brightest thing on every page → a global control is quiet and trails (Carbon UI shell header).
- A selected segment shows four cues (fill, ring, weight and colour) and reads as focus → selection takes one or two cues and never the focus ring's look ([*Visual states of controls*](#visual-states-of-controls)).
- A report screen shows five accent spots → one; the blur test (NN/g visual hierarchy) shows where the eye goes.
- A form 704px wide sits in a 960px column, leaving the right third empty, while list pages end their header at the content's edge → the form page's header and form share one narrow width, so title, form and actions share edges (Polaris page).
- On a phone four summary tiles stack one per row, about 480px before the first table → the tiles take less height so the content starts in the first screen; most viewing time is in the first screenful (NN/g scrolling and attention).

**Accessibility**
- [required] [2.4.2 Page Titled](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html) for the document title; [1.3.1](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html): the visible title is the heading (code-standard rule 1 owns the outline).
- [required] [1.3.2](https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html) and code-standard rule 2 for the header: title then actions.

**Build**
- [moderate] *Elements:* one page-header component per page holding the title (`h1`), an actions group at the trailing end and an optional band for search, filters and tabs (Polaris, Atlassian and Primer above).
- [required] *Rules:* code-standard rule 2 (reading order) and code-standard rule 3 (one container per band).

**Check**
- *Script:* could assert one page-header instance per page, the title heading's box in the top fifth of the first viewport at the content's leading edge, at most one primary button, at the header row's trailing end, and on a phone the first content block's top within the first viewport.
- *Judgement:* blur the screenshot by 10px: is the strongest blob the page's one thing, not decoration or a global control (NN/g visual hierarchy)?

**Sources:** Apple (HIG layout, read as JSON), NN/g (horizontal attention, scrolling, visual hierarchy, visual design principles), Polaris (header source and Shopify's page docs), Atlassian (page header docs and source), Primer (PageHeader CSS) and Carbon (UI shell header). Read rendered: Material 3 and Geist publish no page-header guidance; Spectrum's app header takes "only use one call-to-action (CTA) button" ([Spectrum header](https://spectrum.adobe.com/foundations/app-frame/header-browsing-context)), as button hierarchy has it. Not read: Refactoring UI (blocked); Carbon's page-header pattern (404).

---

## Hero header on a landing or overview page

The large heading block at the top of a landing, start or overview page: a heading, a short description, one or two actions and sometimes an image or a background. The ordinary header of an app page is [*Composition of an app page*](#composition-of-an-app-page-header-content-and-the-first-focal-point); an article's header and a magazine home are [editorial](../profiles/editorial.md); brand on a documentation home is [documentation](../profiles/documentation.md); a region kept dark is a theme scope ([*Theming and dark mode*](#theming-and-dark-mode)).

**Use when / don't use**
- [moderate] **Use a hero where people learn about a product, not where they work in it.** Cloudscape: for "expressive use-cases", "at the initial stages of a journey", "pages with low level of interactivity", and "Don't use a hero header in productive use cases where users need to focus on performing a task or interact with large amounts of data" ([Cloudscape hero header](https://cloudscape.design/patterns/general/hero-header/)); Primer Brand's hero "is not designed to provide a lot of information" ([Primer Brand Hero](https://primer.style/brand/components/Hero/)). GOV.UK ships no hero: a service starts on a content page with a heading, a few lines and one button ([GOV.UK start using a service](https://design-system.service.gov.uk/patterns/start-using-a-service/)).
- [weak] **Never a default on every page.** Cloudscape: "used with intent, to support a given use case, and not as a default across any particular site" (Cloudscape hero header).

**What good looks like**
- [strong] **The hero holds the page's one `h1`.** Cloudscape: "Use h1 for headings" (Cloudscape hero header); Primer Brand renders its heading "as an h1 element by default" (Primer Brand Hero); USWDS's hero heading is `h1.usa-hero__heading` ([USWDS hero source](https://github.com/uswds/uswds/tree/develop/packages/usa-hero/src)); Carbon for IBM.com's leadspace heading takes `role="heading"` and `aria-level="1"` ([Carbon for IBM.com leadspace source](https://github.com/carbon-design-system/carbon-for-ibm-dotcom/tree/main/packages/web-components/src/components/leadspace)).
- [strong] **A short heading.** Cloudscape: "Aim for a maximum of five words" (Cloudscape hero header), no terminal punctuation; Primer Brand: "The heading should not exceed two lines" (Primer Brand Hero); USWDS's landing template: "keep your tagline to just a few words" ([USWDS landing page template](https://designsystem.digital.gov/templates/landing-page/)).
- [strong] **A short description that says what the product does for the reader.** Cloudscape: "share what the product or service is and how it benefits users" (Cloudscape hero header), kept brief; Primer Brand: "limited to 3–4 lines" (Primer Brand Hero); USWDS's sample copy: "You don't need more than a couple of sentences" (USWDS landing page template); GOV.UK: "just enough information to help them understand what the service does" (GOV.UK start using a service).
- [strong] **One primary action; a second one is secondary or a plain link.** Primer Brand pairs a primary and a secondary button; GOV.UK takes one start button and "if you need a secondary call to action, use a standard link" (GOV.UK start using a service); USWDS's hero carries one `usa-button`. Cloudscape sets the ceiling at three: "Don't use more than three action buttons" (Cloudscape hero header). The one-primary rule is [button: *Button hierarchy*](../components/button.md#button-hierarchy).
- [moderate] **Text on the leading side, media on the trailing side or below.** Cloudscape's content area sits on the left with an optional secondary panel at a quarter of the width ([Cloudscape content layout source](https://github.com/cloudscape-design/components/tree/main/src/content-layout)); Primer Brand aligns to the start "to allow for an image ... on the right" (Primer Brand Hero), with media at `block-end` by default, and centres only when there is no asset or the asset is centred.
- [moderate] **The background runs full width; the content keeps the page's maximum width.** Cloudscape: the background "spans across 100% of the available space, independent of the maximum content width" (Cloudscape hero header); Primer Brand's contained grid stops at 1280px.

**How**
- [strong] **Text over an image sits on a solid panel or a scrim, never straight on the photo.** Cloudscape: "use a container component to increase color contrast between the image and the text" (Cloudscape hero header); USWDS puts the heading in a solid `usa-hero__callout` panel over the background image; Carbon for IBM.com lays a gradient scrim over the leadspace image; Primer Brand uses its muted description "only when contrast is sufficient and no background imagery is present" (Primer Brand Hero).
- [moderate] **Narrow screens stack.** Cloudscape's secondary panel drops below the content on narrow widths (content layout source); Carbon for IBM.com's media takes a 4:3 box below its large breakpoint (leadspace source).
- [weak] **A video in a hero waits for a press.** Primer Brand's hero video is a poster with a `Play video` button and no autoplay (Primer Brand Hero source).
- [weak] **Repeat the call to action lower on a long page** rather than make the hero taller: Primer Brand: "Consider using the CTA banner to replicate the content and actions in other parts of the page." (Primer Brand Hero)
- [weak] **A dark hero is a theme scope**, so its links and focus ring take the dark values ([*Theming and dark mode*](#theming-and-dark-mode)).

**Cases**
- A tool's dashboard opens with a 400px banner and a slogan → remove it; a working page starts with its [page header](#composition-of-an-app-page-header-content-and-the-first-focal-point) and its content (Cloudscape: the attention a hero draws "can reduce the user focus", Cloudscape hero header).
- A hero heading of two sentences → the first clause as the heading, the rest as the description (Cloudscape's five words, Primer Brand's two lines).
- Four buttons in a hero → one primary, one secondary or a link; the rest move to the page body (GOV.UK, Primer Brand).
- White text straight on a photo passes contrast on one crop and fails on another → a solid panel or a scrim behind the text, checked at every crop (USWDS, Carbon for IBM.com).
- The hero and the page header both carry an `h1` → one `h1`, in the hero.
- A looping background video → a poster image and a play button; motion is [*Motion*](#motion)'s.

**Accessibility**
- [required] [1.4.3 Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) for every text over the background, at every crop and breakpoint; Primer Brand holds its description to "a minimum contrast ratio of 4.5:1 at all times" ([Primer Brand Hero](https://primer.style/brand/components/Hero/)).
- [required] [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) for a background video or animation that runs over five seconds.
- [required] [1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html): a decorative background or illustration is a CSS background or `alt=""`; an image that carries meaning has alt text ([content: *Alt text*](content.md#alt-text)).
- [required] [1.3.1](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html): the hero's heading is a heading element, not styled text, and the page keeps one `h1` (code-standard rule 1).

**Build**
- [strong] *Elements:* the hero's heading is the `h1`, then a `p` description, then an actions group of a primary `a` or `button` and at most one secondary; the image, when it carries no meaning, is a CSS background or `img alt=""` (Cloudscape, Primer Brand, USWDS, Carbon for IBM.com above).
  ```html
  <section class="hero" aria-labelledby="hero-title" data-media="inline-end">
    <div class="hero-content">
      <h1 id="hero-title">Track every release</h1>
      <p>One place for builds, reviews and deploys.</p>
      <div class="hero-actions">
        <a class="button" data-hierarchy="primary" href="/start">Get started</a>
        <a href="/docs">Read the docs</a>
      </div>
    </div>
    <img class="hero-media" src="…" alt="">
  </section>
  ```
- [contested] *Landmark:* Primer Brand labels its `section` by the heading (`aria-labelledby`) and USWDS with `aria-label="Introduction"`, which makes the hero a region landmark; Cloudscape: "Don't add unnecessary markup for roles and landmarks" ([Cloudscape hero header](https://cloudscape.design/patterns/general/hero-header/)). A page whose hero is the start of `main` needs no extra landmark ([HTML semantics: *Landmarks*](../../code/html-semantics.md#landmarks)).
- [weak] *States as attributes:* where the media sits is one attribute (Primer Brand's `block-end`, `inline-start`, `inline-end`), the background treatment another (Cloudscape's `default`, `high-contrast`, `divider`); no class per combination.
- [required] *Keyboard:* the actions are links or buttons in reading order, heading first (code-standard rule 2); a video's play control is a `button` with a name (code-standard rule 18).

**Check**
- *Script* could: assert one `h1` per page and that it sits in the hero when there is one; count primary buttons in the hero (one); measure text contrast against the background image at each breakpoint's crop; flag a hero on a page whose main content is a table or a form.
- *Judgement:* does this page need a hero at all, and does the description say what the product does for the reader?

**Sources.** Cloudscape's pattern page and content-layout source, Primer Brand's Hero page and source, USWDS's hero source and landing-page template, Carbon for IBM.com's leadspace source and GOV.UK's start-page pattern, as linked. USWDS's hero component page is gone (404) and its guidance survives only in the template and source; Carbon for IBM.com's guidance pages could not be read, so its items rest on source. No system checked publishes a hero height, a description length in characters or a rule for background video under reduced motion. Nothing found in Atlassian, Polaris, Fluent 2, Material 3 or PatternFly: Atlassian's, Fluent's and Material's documentation sites could not be searched, so that is not proof of absence.

---

## Content width and white space

How wide each kind of content runs, and how much air a dense tool keeps. The page grid and breakpoints are [*Layout and grid*](#layout-and-grid); density modes are [*Density modes*](#density-modes).

**What good looks like**
- [strong] **Width follows the content: reading narrow, data wide, boards fluid.** Atlassian: fixed-narrow, 864px, "for long-form content such as blogs and articles, to limit line length"; fixed-wide, 1296px, "the default for most experiences"; fluid "when content expands horizontally and has no natural maximum width" ([Atlassian grid](https://atlassian.design/foundations/grid)); Shopify: "Use small width for forms" and, for resource index pages, "set the page's inlineSize to large … when merchants are dealing with lists of data that have many columns" ([Polaris page](https://shopify.dev/docs/api/app-home/polaris-web-components/layout-and-structure/page), [Shopify layout](https://shopify.dev/docs/apps/design/layout)); Primer's page container widths are 768, 1012 and 1280px and full ([Primer PageLayout CSS](https://raw.githubusercontent.com/primer/react/main/packages/react/src/PageLayout/PageLayout.module.css)); Apple's layout guides "restrict the width of text for optimal readability" ([Apple HIG layout](https://developer.apple.com/design/human-interface-guidelines/layout)).
- [moderate] **Dense regions are fine; a dense page is not.** Carbon: "Sections of a UI are allowed to be dense, but the whole page should not be crowded; there should be white space to let the user's eye rest" ([Carbon spacing](https://carbondesignsystem.com/elements/spacing/overview/)); NN/g, the other way: content "becomes overly dispersed across long scrolling pages with expansive white space and enlarged images and fonts" ([NN/g content dispersion](https://www.nngroup.com/articles/content-dispersion/)).

**How**
- [weak] **More space around the important thing.** Carbon: "if you have an element or content of high importance on the page, consider giving it extra surrounding space to help it attract focus" (Carbon spacing).
- [weak] **Fluid only where there is no natural maximum.** Atlassian: "Use sparingly, because at very large viewports, text lines can become too long and visual relationships between elements may break down" (Atlassian grid).

**Cases**
- A narrow table sits in a 1296px page with half the width empty → the page takes the width its content needs, or the table stays narrow and the empty side is left, not stretched.
- A tool page has 64px between every block "for air" and needs three screens for one week → dense regions, white space between them, not everywhere (Carbon spacing, NN/g content dispersion).

**Accessibility**
- [weak] [1.4.8 Visual Presentation](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html), at AAA and so context only, for prose line length; Reflow (1.4.10) is [*Layout and grid*](#layout-and-grid)'s.

**Build**
- [required] Each width is a container variant per code-standard rule 11: narrow, default, wide, full.

**Check**
- *Script:* could assert prose blocks within 75ch or the narrow width, the page container's width matching its declared variant.
- *Judgement:* does each region's density match how often it is scanned?

**Sources:** Atlassian grid, Shopify (page docs and layout), Primer (PageLayout source), Apple (HIG layout), Carbon spacing and NN/g. Material 3, read rendered, gives window margins of 16dp under 600dp and 24dp above, and a fixed pane of 360dp ([Material expanded layout](https://m3.material.io/foundations/layout/applying-layout/expanded)); it sets no content cap. Column widths inside a table are [tables](../patterns/tables.md).

---

## Typography

**What good looks like**
- [moderate] A handful of named text styles, each a fixed size, weight and line height.
- [moderate] **A product uses a subset of its scale, not all of it.** Material: "Your product likely will not need all 15 default styles from the Material Design type scale. In this example, five sizes are chosen for a reduced set" ([Material type scale](https://m3.material.io/styles/typography/type-scale-tokens)); Spectrum: "a single product won't need all of these sizes, and especially at the same time" ([Spectrum typography](https://spectrum.adobe.com/foundations/typography/typography-system)).
- [weak] **A screen uses about three sizes.** NN/g: "Use no more than 3 sizes — small, medium, and large" ([NN/g visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)); no design system sets a count per screen. Extra levels come from weight and colour (*Hierarchy*, below).
- [weak] Hierarchy from a few clearly different steps, using weight and colour as well as size.
- [moderate] Body text 45 to 80 characters a line, line height around 1.5, paragraphs spaced more than lines, left-aligned.
- [strong] Sentence case; no light weights at body sizes.

**How**
- [moderate] Ramp: take the project's styles. With none, a productive ramp in the shape of [Carbon's](https://carbondesignsystem.com/elements/typography/overview/) (12, 14, 16, 18, 20, 24, 28, 32…) or [Fluent's](https://fluent2.microsoft.design/typography) (Body 14/20, Title 3 24/32). How many of its styles a product uses is the next two items' (above). A site that also sets long-form content takes a geometric scale and draws a looser subset of it ([type for UI and long-form content](#type-for-ui-and-long-form-content)). Line height tightens as size grows.
- [weak] Hierarchy: adjacent levels should differ by more than one step, or by weight. [Apple](https://developer.apple.com/design/human-interface-guidelines/typography): "Adjust font weight, size, and color as needed", and avoid Ultralight, Thin and Light weights at small sizes.
- [moderate] Measure: set prose with a `ch` maximum around 65 to 75, never above 80. Tables, code and dashboards do not inherit the prose measure.
- [moderate] Leading: about 1.5 for body; paragraph spacing larger than line spacing; no justified text.
- [weak] Case: [Fluent](https://fluent2.microsoft.design/typography): "Use sentence case" and do not use all caps for attention. Small all-caps labels are a one-off unless the system defines them.
- [required] Visual hierarchy may differ from document hierarchy: a card title can be an `h3` and look small. The heading level is code's (code-standard rule 1); the look is the style.
- [strong] **Line height by size.** It falls as size rises: body about 1.5 (Better Web Type: "usually between `1.3` and `1.7`", [5 keys](https://betterwebtype.com/5-keys-to-accessible-web-typography/); Pimp my Type: "around 1.5 to 1.6" on desktop, [line length and line height](https://pimpmytype.com/line-length-line-height/)); headings "between 110 and 120%" ([8 tips](https://betterwebtype.com/8-tips-for-remarkably-better-typography/)); small UI text and components "1.2 to 1.3", a one-line button sometimes 1 (Pimp my Type, [line length and line height](https://pimpmytype.com/line-length-line-height/)). In a tool, a line height on the 4px grid: 12/16, 13/20 or 14/20, 16/24, as Radix's ([Radix typography](https://www.radix-ui.com/themes/docs/theme/typography)) and Material's tokens do. That is a choice for px tokens, not a rule: a percentage line height gives fractional pixels that the browser renders as they are, and a type scale does not have to land on whole lines (see *No baseline grid* below). Longer lines need more leading (the size, leading and measure "triangle", [Better Web Type](https://betterwebtype.com/triangle/)).
- [moderate] **Space round headings by ratio.** Better Web Type wants the margin above a heading "at least 2x of the one below" ([8 more tips](https://betterwebtype.com/8-more-tips-for-remarkably-better-typography/)), which is design-standard rule 7 with a ratio. Its rhythm article derives every margin from the body line height ([rhythm](https://betterwebtype.com/rhythm-in-web-typography/)); take the ratio, and the values from the spacing scale ([type for UI and long-form content](#type-for-ui-and-long-form-content)).
- [strong] **Tracking.** All caps and small caps are always spaced out: Better Web Type "5 to 10%" ([Better Web Type, rhythm](https://betterwebtype.com/rhythm-in-web-typography/)) (and "Always, ALWAYS letter-space uppercase", [8 tips](https://betterwebtype.com/8-tips-for-remarkably-better-typography/)); Pimp my Type starts at `letter-spacing: 0.1em` and never tightens caps ([spacing all caps](https://pimpmytype.com/spacing-all-caps/)). Large headings tighten "by 1 to 2% maximum" (8 more tips); Radix's ramp runs from +0.0025em at 12px to −0.025em at 60px. Tracking in `em`, so it follows the size.
- [weak] **Weights.** Avoid light weights at text sizes: "At font size sizes between 14 to 20 px or smaller, it soon looks too delicate" ([Pimp my Type, light fonts](https://pimpmytype.com/light-fonts/)). At small UI sizes "avoid too bold and too compressed styles" ([Pimp my Type](https://pimpmytype.com/fifa-2026-font/)): a dense tool uses regular and semibold (400 and 600, or 500), two weights, no third.
- [weak] **Figures.** Numbers that line up in columns or change in place take tabular figures: "the preferred spacing for columns of numbers, such as tables, price lists and listings", and anywhere "you don't want things to jump and bounce around"; proportional figures "blend in better with running text" ([Pimp my Type, iOS clock](https://pimpmytype.com/ios-clock/)).
- [moderate] **One family.** "ask yourself the question if you really need another typeface… You can achieve a lot with only one typeface by using a different style" ([Pimp my Type, pairing](https://pimpmytype.com/pairing-fonts/)); "You simply can't go wrong by using the styles of one super family" ([Better Web Type, combining fonts](https://betterwebtype.com/guide-to-combining-fonts/)). A tool needs a UI sans and, at most, a mono for code and token names.

**Cases**
- A dashboard uses 13, 14 and 15px for three label levels → nobody can see the difference; collapse to two styles and separate them by weight or colour.
- A docs paragraph runs 110 characters at 1440px → cap the measure in `ch` and count the characters it renders: neither unit holds a fixed count across typefaces. A `ch` is the width of the zero, wider than an average letter in most sans faces; in Inter, `65ch` measured about 80 characters and `55ch` about 71–79.
- Title Case headings throughout → sentence case, keeping proper nouns.
- A light 300 weight is used for 14px body copy → regular weight; light weights fail legibility first at small sizes.
- Content pages render rich text flattened by the component reset → restore a prose scale (code-standard rule 7).
- Section labels in 11px uppercase with no tracking → sentence case at the label size; if the system keeps caps, track them 0.05 to 0.1em.
- A count column in a table jitters as values update → `font-variant-numeric: tabular-nums` on the column.
- A 32px page title keeps the body's 1.5 line height and its two lines drift apart → 1.1 to 1.2 for headings.

**Accessibility**
- [required] [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) (AA) contrast for text; figma-standard rule 32 in a component. Text at least 12px in a component: figma-standard rule 26.
- [moderate] [1.4.8 Visual Presentation](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html) (AAA, adopted here as the target for prose: its line length, line spacing, paragraph spacing and unjustified text).
- [required] [1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) and [1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html): sizes in rem (code-standard rule 54), no fixed heights around text.

**Build**
- [required] A text style is written per code-standard rule 54; prose follows code-standard rule 7.
- [moderate] Measure is a `max-inline-size` in `ch` on the prose column; heading level is markup, independent of the style (beyond code-standard rule 1).
- [weak] Detail: [figma handoff: text styles to type tokens](../../code/figma-handoff.md#text-styles-to-type-tokens) and [responsive: fluid type](../../code/responsive.md#fluid-type).

**Check**
- *Script:* could measure rendered characters per line of body paragraphs at each breakpoint, unitless line height, paragraph spacing against line spacing, justified text, sizes off the ramp, and Title Case or all-caps headings. On Figma, every text layer on a named style (figma-standard rule 29).
- *Judgement:* at a glance, does the most important text read first and the rest in order?

**Sources:** line length disagrees: [Butterick](https://practicaltypography.com/summary-of-key-rules.html) 45–90 (commentary), [Baymard](https://baymard.com/blog/line-length-readability) 50–75, GOV.UK 75, WCAG 80, [Material](https://m3.material.io/foundations/layout/applying-layout/window-size-classes) "between 40–60 characters per line", [Spectrum](https://spectrum.adobe.com/foundations/typography/applying-the-type-system) "roughly 70 characters wide", "at least between 50 and 120". 65–75 sits inside Baymard's 50–75 and at GOV.UK's 75; the cap is WCAG's 80, and the others sit under it. [Better Web Type](https://betterwebtype.com/5-keys-to-accessible-web-typography/) (55–65) and [Pimp my Type](https://pimpmytype.com/line-length-line-height/) (60–80) sit in the same band. Better Web Type gives caps tracking as both "5 to 10%" ([rhythm](https://betterwebtype.com/rhythm-in-web-typography/)) and "up to 5%" ([8 tips](https://betterwebtype.com/8-tips-for-remarkably-better-typography/)); 0.05em is its 5%. Neither author sets a scale ratio for dense UI or a count of sizes; the count is this section's own items (Material, Spectrum, NN/g), and the sizes a tool screen shares are [one size scale per screen](#one-size-scale-per-screen)'s.

---

## Type for UI and long-form content

**What good looks like**
- [strong] One size scale serves components and long-form content; content draws a subset of it, wider apart, and is set looser.
- [strong] Spacing between prose elements lives in one prose container; text styles and UI components carry no margins. The rhythm stops at a component's edge: a component in the flow is one block, the gaps round it come from the flow, the spacing inside it from the component's own tokens.
- [required] Space around a heading follows design-standard rule 7, and above a sub-heading there is clearly more than between paragraphs.
- [required] Every value is a ratio or a token: line height unitless, spacing from the spacing scale (code-standard rule 22), units per code-standard rule 54, never a number derived to sit on a grid.

**How**
- [strong] **One scale, two role sets.** Of the systems checked (2026-11), all but Carbon keep one size scale, among them [GOV.UK](https://design-system.service.gov.uk/styles/type-scale/) ("underpin all of the typographic styles"), [Radix](https://www.radix-ui.com/themes/docs/theme/typography), [Atlassian](https://atlassian.design/foundations/typography) ("Body L is the default size for long-form content", Body M "in components"), Primer, Spectrum, USWDS, Material, Apple (loose leading "in wide columns or long passages", [HIG](https://developer.apple.com/design/human-interface-guidelines/typography)). [Carbon](https://carbondesignsystem.com/elements/typography/type-sets/) splits productive from expressive, and its sizes still overlap. Name styles by role and size, not by tag: a level is not a size. One weight per role: every heading level the same weight, so size sets the level, and the largest display sizes a step lighter.
- [weak] **A geometric scale, stated as a list.** A ratio (1.125, 1.2, 1.25) gives every size a reason; components step through adjacent sizes, content through every other one (1.125² ≈ 1.27, close to GitHub's markdown 1 / 1.25 / 1.5 / 2 and GOV.UK's 19 / 24 / 36 / 48). Publish the list itself: rounding drops and adds steps (16 × 1.125ⁿ to 2px gives 26, 32 and 42 as well as 28 and 36), and a step chosen off the formula (a round 48 where it gives 46) is named as an exception.
- [moderate] **Display leading.** None of the systems read ships display leading below 1.0: Tailwind, Radix and GOV.UK desktop use 1.00, Carbon falls to 1.05 at 156px, Material 3 and Bootstrap sit at 1.12–1.22; no design system documents descender clashes, and a foundry (MyFonts) says caps can go tighter than mixed case because they have no descenders. Below 1.0 in lowercase or mixed case has no shipping precedent, so test it in the typeface at its longest real text ([Tailwind theme](https://raw.githubusercontent.com/tailwindlabs/tailwindcss/main/packages/tailwindcss/theme.css), [Radix typography](https://raw.githubusercontent.com/radix-ui/themes/main/packages/radix-ui-themes/src/styles/tokens/typography.css), [GOV.UK responsive typography](https://raw.githubusercontent.com/alphagov/govuk-frontend/main/packages/govuk-frontend/src/govuk/settings/_typography-responsive.scss), [Carbon type styles](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/type/src/styles.ts), [Material type scale](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-sys-typescale.scss), [Bootstrap variables](https://raw.githubusercontent.com/twbs/bootstrap/v5.3.3/scss/_variables.scss), [MyFonts, display line spacing](https://myfonts.com/pages/fontscom-learning-fontology-level-2-display-typography-line-spacing)).
- [strong] **Reading sizes and leading.** Reading body 16–20px (prose-lg 18, GOV.UK 19, Ghost 20) at about 1.5 (Pimp my Type 1.5–1.6; Better Web Type ~1.4); UI text 1.4–1.5 (14px at 20, 16 at 24); headings fall from about 1.3 at 20px to 1.1 at 48px (GOV.UK 24/30, 36/40, 48/50; [Tailwind typography](https://github.com/tailwindlabs/tailwindcss-typography/blob/main/src/styles.js)). Set it by role, not by size: one value for reading text (1.5), one for labels and other one-line UI text (1.3: Spectrum sets component text at 1.3 against body 1.5, Carbon's label is 12/16 and its compact body 14/18, Material, Fluent and Atlassian use 12/16), one for headings (1.2), one for display sizes (1.1), as Primer and GOV.UK do; Material and Tailwind instead step each size onto 4px (22/28, 28/36), which buys whole box heights and costs a lookup table, not rhythm. Figma takes it as a percentage (150%), unless it is bound to a variable, which is px; code takes the same number unitless (1.5). [Rello et al. 2016](https://dl.acm.org/doi/10.1145/2858036.2858204) report little effect of line spacing within the usual range (abstract; the paper was not re-read here).
- [moderate] **Which style a component's text takes.** Five of seven systems set button, tab, menu item, option and input value at one control size, 14: Carbon, Primer, Atlassian, Fluent 2 and Spectrum 2. Material 3 splits it, button and tab at 14 and 500 (`label-large`, `title-small`), menu item and input value at `body-large`, 16; Polaris sets button and tab at 12 and 550 (`bodySm`), menu item and input at 13. The heavier weight goes to the button in six (Carbon's is 400), seldom to the rest: Carbon's, Primer's and Fluent's tabs are regular until selected, and most menu items are regular. The input value keeps the body family at regular weight ([text input](../components/text-input.md)). The small step, 12, goes to helper and error text in Carbon, Primer, Atlassian, Fluent 2 and Material 3, while Polaris keeps them at its 13 body and Spectrum 2 at its 14 control size; tooltips are 12 except Carbon's 14 (`body-01`) and Polaris's 13; badges are 12, Material 3's 11 (`label-small`). The reading style goes to text that can run over several lines (Material 3's rich tooltip is `body-medium`, 14; dialog bodies and card descriptions not re-read in 2026-12), headings to a container's title. Only Carbon and Material 3 have a label role, and no system states the rule. Read from each system's source, a button and a field file each: Carbon ([button](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/button/_mixins.scss), [form](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/form/_form.scss)), Polaris ([Button.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Button/Button.tsx), [TextField](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/TextField/TextField.module.css)), Primer ([ButtonBase](https://github.com/primer/react/blob/main/packages/react/src/Button/ButtonBase.module.css), [FormControlCaption](https://github.com/primer/react/blob/main/packages/react/src/FormControl/FormControlCaption.module.css)), Atlassian ([button-base.tsx](https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/master/design-system/button/src/new-button/variants/shared/button-base.tsx), [message.tsx](https://bitbucket.org/atlassian/atlassian-frontend-mirror/src/master/design-system/form/src/message.tsx)), Material 3 ([filled button](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-filled-button.scss), [filled text field](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-filled-text-field.scss)), Fluent 2 ([Button styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/Button/useButtonStyles.styles.ts), [Field styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-field/library/src/components/Field/useFieldStyles.styles.ts)), Spectrum 2 ([Button.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Button.tsx), [Field.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Field.tsx)).
- [moderate] **An option's title over its description.** In a checkbox, menu or list row with a second line, all eight systems read set the description in their secondary text colour, and five also set it a step smaller: Carbon 14 over 12 (`helper-text-01`), Primer 14 over 12, Material 3 16 over 14 (`body-large` over `body-medium`), Spectrum 2 one step down (`ui` over `ui-sm`), Fluent 2 14 over 10 (`caption2`). GOV.UK (19 over 19), Polaris (13 over an inherited size, `subdued`) and shadcn (14 over 14) keep one size and change only the colour. The title stays the control text, never a separate label style: regular in Carbon, Material 3, Fluent 2, GOV.UK and Polaris, heavier in shadcn (500), Spectrum 2 (medium, on every menu item) and Primer (600, only when the row has a description; a list mixing rows with and without one resets every title to regular). No system sets the description larger than its title, and none states a reason for its choice. Read from source: [Carbon form](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/form/_form.scss) and [checkbox](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/checkbox/_checkbox.scss), [Primer ActionList](https://github.com/primer/react/blob/main/packages/react/src/ActionList/ActionList.module.css), [Material 3 list tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-list.scss), [Spectrum 2 Menu.tsx](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/Menu.tsx), [Fluent 2 MenuItem styles](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-menu/library/src/components/MenuItem/useMenuItemStyles.styles.ts), [GOV.UK hint](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/hint/_mixin.scss), [Polaris Choice.tsx](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Choice/Choice.tsx), [shadcn field.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/field.tsx).
- [strong] **Content heading sizes.** Reading sites set headings as ratios of the body: h2 about 1.5–1.7×, h3 about 1.25×, h4 at the body size in bold ([Tailwind typography](https://github.com/tailwindlabs/tailwindcss-typography/blob/main/src/styles.js) `prose-lg`: 18 body, h1 48, h2 30, h3 24, h4 18, code blocks 16; [GitHub markdown](https://github.com/sindresorhus/github-markdown-css): h2 1.5em, h3 1.25em, h4 1em; [GOV.UK](https://design-system.service.gov.uk/styles/type-scale/): 19 body, 48, 36, 24, 19). On an 18 body that comes to 48, 28, 22 and 18 on a 1.125 scale; an h2 two content steps above the body (36) reads as a second title.
- [weak] **Helper and error text: the small step, with no stated reason.** Carbon, Primer, Atlassian, Material 3 and Fluent 2 set it at 12/16, but none says why, and they disagree on its role: Carbon's `label-01` covers "field labels in components, error messages, and captions" ([Carbon type sets](https://github.com/carbon-design-system/carbon-website/blob/main/src/components/TypesetStyle/typeSets.js)), while Material 3's supporting text is `BodySmall` ([FilledTextFieldTokens.kt](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/FilledTextFieldTokens.kt)) and Primer's is `body-small`, "for discrete UI applications, such as helper, footnote text" ([Primer typography tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/typography/typography.json5)). GOV.UK sets hint at 19 and the error message at 19 bold, the body size ([govuk-frontend error-message](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/error-message/_mixin.scss)); USWDS and Polaris also keep both at body size. Primer's 12/16 caption "doesn’t pass accessibility requirements" (Primer typography tokens) outside single lines. An error the person must act on is safest at the field value's size.
- [moderate] **A lead paragraph is a reading-site role, one per page.** GOV.UK: "A lead paragraph is an introductory paragraph that you can use at the top of a page to summarise the content… you should only use it once per page" ([GOV.UK paragraphs](https://design-system.service.gov.uk/styles/paragraphs/)); NHS.UK says the same at 26px ([NHS typography](https://service-manual.nhs.uk/design-system/styles/typography)). USWDS `usa-intro` ([source](https://github.com/uswds/uswds/blob/develop/packages/usa-intro/src/styles/_usa-intro.scss)), Bootstrap `.lead` ([_type.scss](https://github.com/twbs/bootstrap/blob/v5.3.8/scss/_type.scss)), Tailwind Typography's `lead` ([styles.js](https://github.com/tailwindlabs/tailwindcss-typography/blob/main/src/styles.js)), Primer CSS's legacy `.lead` ([typography.scss](https://github.com/primer/css/blob/main/src/utilities/typography.scss)) and the Guardian's standfirst ([Standfirst.tsx](https://github.com/guardian/dotcom-rendering/blob/main/dotcom-rendering/src/components/Standfirst.tsx)) ship one; product systems (Polaris, Atlassian, Material 3, Fluent 2, Spectrum, Apple) have none, and Carbon's nearest, `fluid-paragraph-01`, is for long callouts. The lead sits 1.18 to 1.43 times body: GOV.UK 24 on 19, NHS 26 on 19, USWDS 22 on 16, Bootstrap and Tailwind 20 on 16, Primer 20 on 14, the Guardian 20 on 17. Add one only where pages open with a summary.
- [strong] **On a phone, body holds and headings step down.** GOV.UK stopped shrinking body text on small screens in version 6 ([changelog](https://github.com/alphagov/govuk-frontend/releases/tag/v6.0.0)), citing visually impaired readers, and steps only headings (48 → 32, 36 → 27, 24 → 21, [`_typography-responsive.scss`](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/settings/_typography-responsive.scss)); USWDS, Material, Atlassian and Polaris also hold body, and [Apple](https://developer.apple.com/design/human-interface-guidelines/typography), [Spectrum](https://github.com/adobe/spectrum-design-data/blob/main/packages/tokens/src/typography.json) and [Fluent](https://fluent2.microsoft.design/typography) make touch text larger, never smaller. Reading sites at 375px set the page title at 27–32px, 1.6–1.9 times their body (GOV.UK 32 on 19, Medium 32 on 18, the Guardian 28 on 17, Wikipedia 27 on 16; the toolkit's own reading of the live pages, 2026-11), where MDN and GitHub Docs keep 40 for short titles. Keep the body style and move each heading down.
- [moderate] **Large reading text and the smallest heading on a phone.** Only Carbon scales a large reading style down by design (24 to 32, fluid) and GOV.UK steps `body-l` 24 → 21; Material, Primer and Atlassian keep body at 16 with no style in the 21–30 range. No system checked drops its smallest heading below about 14: GOV.UK and Carbon hold it, Polaris and Primer merge it onto a body size. Ties between heading levels are shipped only where weight or role separates them (Carbon expressive 05 and 06 at 32, GOV.UK `heading-s` against body at 19) ([GOV.UK responsive typography](https://raw.githubusercontent.com/alphagov/govuk-frontend/main/packages/govuk-frontend/src/govuk/settings/_typography-responsive.scss), [Carbon type styles](https://raw.githubusercontent.com/carbon-design-system/carbon/main/packages/type/src/styles.ts), [Material type scale](https://raw.githubusercontent.com/androidx/androidx/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/TypeScaleTokens.kt), [Primer typography tokens](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/typography/typography.json5), [Polaris tokens](https://unpkg.com/@shopify/polaris-tokens@9.4.2/dist/css/styles.css), [Atlassian typography](https://atlassian.design/foundations/typography)).
- [contested] **Phone sizes from the same list.** Polaris, Primer and Radix give each heading the next style's desktop size ([Polaris CSS](https://cdn.jsdelivr.net/npm/@shopify/polaris/build/esm/styles.css): 36 → 30, 30 → 24, 24 → 20; [Primer's typography tokens](https://cdn.jsdelivr.net/npm/@primer/primitives/dist/css/functional/typography/typography.css) say to use the next title down on narrow viewports; [Radix](https://www.radix-ui.com/themes/docs/theme/breakpoints) leaves the step to the author); GOV.UK, Spectrum and Fluent set values their desktop list lacks; [Carbon](https://github.com/carbon-design-system/carbon/blob/main/packages/type/src/fluid.ts) is fluid. Staying on the list keeps one list in Figma and code, and a phone mode only re-points styles ([fluid type](../../code/responsive.md#fluid-type)). It has two costs: the top of a geometric scale is coarse (on 1.125, 48 → 36 → 28 are jumps of 1.33 and 1.29), and stepping down can land two levels on one size, as GOV.UK's 27 and 24 both become 21; check that no two levels collide.
- [strong] **Line height holds by role across widths.** Only Polaris tightens heading leading on narrow screens, with no reason given: GOV.UK's 36 point is 1.11 at both widths, Carbon's fluid headings loosen from 1.17 at 48 to 1.25 at 32, Radix's ratio rises as it steps down, and Spectrum, Bootstrap and USWDS keep one ratio (sources as linked above). A wrapped heading at 1.3 falls apart where 1.1 holds ([Pimp my Type](https://pimpmytype.com/line-length-line-height/), commentary); a heading that looks loose once it wraps on a phone is usually too big, so try the next size down before a tighter line height, and test each level at its longest real text at 375px.
- [moderate] **When Figma needs the line height in px.** A line height that switches with a mode (Desktop, Mobile) is a number variable, and Figma binds it only as px ([figma handoff: text styles to type tokens](../../code/figma-handoff.md#text-styles-to-type-tokens)). Start from the ratio by role above; each mode's px value is that ratio times the size, rounded to a whole px. Rounding further, to the 4px grid as Material and Tailwind do, is a choice the project names, because it departs from the [required] rule that no value is derived to sit on a grid. Code still gets a unitless value, the px divided by the size, and a grid-rounded px makes it grid-derived: 1.5 on 18px rounds to 28px and reaches CSS as 1.556, and the same role lands on different ratios in each mode. That drift is the price of grid rounding: it trades away the ratio holding by role and the rule above that no line height is derived to sit on a grid; take it knowingly, or keep the line height in percent and record a ruling against figma-standard rule 43, which otherwise wants it bound. One reskin project (2026-11) came out at body about 1.33–1.4 and titles about 1.2, and set its display sizes at about 0.9–1.0, tighter than the 1.1 above: one project's choice, not guidance. Any line height under the face's own leading, tight display leading first but often 1.1–1.2 headings too, is a web and Figma value only: SwiftUI's `lineSpacing` adds to the natural leading and cannot be negative ([component-validator, iOS I3](../../../skills/component-validator/references/ios.md#i3--line-height)), so an iOS build of that style sets looser than drawn.
- [weak] **Fitting a scale that grew by hand.** Systems that name a ratio seldom ship it exactly. Atlassian says its scale is "based on the minor third" ([write-up](https://www.atlassian.com/blog/design/implementing-typography-at-scale-the-journey-behind-the-screens)) and publishes 12, 14, 16, 20, 24, 28 and 32 ([docs](https://atlassian.design/foundations/typography/)), where a 1.2 ladder from 12 gives 14.4, 17.3, 20.7, 24.9, 29.9 and 35.8 (the toolkit's arithmetic). [Radix](https://cdn.jsdelivr.net/npm/@radix-ui/themes/tokens.css) lists 12, 14, 16, 18, 20, 24, 28, 35 and 60 as nine steps, the last two far off any ladder. [Spectrum](https://github.com/adobe/spectrum-design-data/blob/main/packages/tokens/src/typography.json) rounds once, 14 × 1.125ⁿ, with no exceptions. Taking each size to its nearest step moves it by at most the square root of the ratio, less one: 9.5% at 1.2 (the toolkit's arithmetic). Before calling a list irregular, check how it was rounded: multiplying the rounded size again gives 12, 14, 17, 20, 24, 29, 35, 42, and rounding each step once gives 12, 14, 17, 21, 25, 30, 36, 43, so a 1.2 list can look off its own ratio by a pixel or three.
- [moderate] **On a phone, heading gaps shrink with the headings.** GOV.UK's spacing units 1–3 (5, 10, 15) hold at every width while 4 drops 20 → 15, 6 30 → 20 and 9 60 → 40 ([`_spacing.scss`](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/settings/_spacing.scss)), so its heading gaps shrink by a quarter to a third, as the headings do, and its paragraph gap (unit 4) shrinks too; [Tailwind's prose](https://github.com/tailwindlabs/tailwindcss-typography/blob/main/src/styles.js) scales every gap in em with the body. A gap tied to a body that holds can hold; space above every heading still exceeds the paragraph gap at the smallest width.
- [moderate] **In Figma, a phone gap is a variant, or a mode only where the whole scale moves.** Figma's help suggests "three modes: desktop, tablet, and mobile" on a spacing collection ([Figma, modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)), but its own Simple Design System keeps space in a one-mode collection: its `Responsive` collection (desktop, tablet, mobile) holds only device facts, `device-width` 1200/768/375 and a type `scale` of 1.25 on mobile, while 13 page, panel and card-grid compositions carry a `Platform=Desktop|Mobile` variant whose Code Connect maps padding 1600 → 600 and gap 1200 → 600 ([SDS `tokens.json`](https://github.com/figma/sds/blob/main/scripts/tokens/tokens.json), [`PageProduct.figma.ts`](https://github.com/figma/sds/blob/main/src/figma/compositions/page/PageProduct.figma.ts)). In code no product system reviewed switches its space tokens: Polaris's `--p-space-*` are fixed and a component re-picks a step at `--p-breakpoints-md-up`, its page padding 200 → 500 ([`space.ts`](https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/themes/base/space.ts), [`Page.module.css`](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Page/Page.module.css)); Primer's viewport ranges are media queries and its Figma size collections have no modes ([primer/primitives](https://github.com/primer/primitives)); Atlassian steps only its grid's gutter and margin per breakpoint ([Atlassian grid](https://atlassian.design/foundations/grid)). GOV.UK alone moves the scale itself (above), which is a mode's shape: one switch on the frame moves every flow gap at once, beside the type's Desktop/Mobile mode. No system checked gives a core component (button, field) a device axis. The shipped kits agree, read through the Figma bridge on 2026-12-10: Carbon's v11 kit keeps `Spacing` (28 variables) at one mode while a `Breakpoint` collection, modes SM 320 to Max 1584, switches 215 variables of grid end margins (16 → 32 → 40), columns, auto-layout direction, show/hide flags and 70 typography values, and its `Screen` sets carry a `Breakpoint` variant; Atlassian's ADS Components kit has a one-mode `Spacing` collection, its `space.*` export one value per token ([`@atlaskit/tokens` 20.14.0 `figma/atlassian-spacing.json`](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.14.0/figma/atlassian-spacing.json)), and a breakpoint axis only on `Browser preview`; Material 3's Design Kit binds no spacing variable at all, its window size classes a variant of the `Layout grid` example and `Context=Mobile|Tablet` on Carousel; Primer's Figma export has `base/size`, `functional/size` and `pattern/size` at one mode each ([`@primer/primitives` 11.10.0 `dist/figma/figma.json`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/figma.json)). So where a kit switches anything by breakpoint it is the grid and the type, never the spacing scale; a gap that differs on a phone is a different step chosen in a variant. The Polaris kit and any GOV.UK kit were not read: Polaris says its kits use variables for space ([version 12](https://polaris.shopify.com/previous-releases/version-12)) but publishes no export, and GOV.UK lists only a community Figma library ([resources](https://design-system.service.gov.uk/community/resources-and-tools/)).
- [strong] **Spacing between prose elements** ([Butterick](https://practicaltypography.com/space-between-paragraphs.html): paragraph space "50–100% of the body text size", not "so large that the paragraphs seem disconnected"; [Better Web Type](https://betterwebtype.com/8-more-tips-for-remarkably-better-typography/): above a heading "at least 2x" below, "sometimes… even 3x"; [WebKit](https://webkit.org/blog/16831/line-height-units/): `margin-block: 1lh`). Shipped values cluster: paragraphs about one body line (Tailwind lg 1.33em, GitHub 16 at 24, GOV.UK 20 at 25, USWDS 1em); list items a quarter to half a line; h2 two to three lines above, half to one below; h3 and h4 above must exceed the paragraph gap or they read as paragraphs (Tailwind lg h3 40 / h4 32 against a 24 paragraph gap). Code blocks one to one and a half lines outside, code at 0.85–0.9 of body (GitHub 85%, Tailwind 0.875em).
- [moderate] **Quotes and figures: a step more than a paragraph, the same above and below.** [Tailwind's prose](https://github.com/tailwindlabs/tailwindcss-typography/blob/main/src/styles.js) (0.5.20) gives a blockquote 32px each side on a 16px body whose paragraphs are 20 apart, and 40 on an 18px body against 24; a figure 32 each side at both sizes, its children's own margins set to 0, the caption a step smaller (14/20 under 16, 16/24 under 18) and 12 or 16 under the image. [GOV.UK's inset text](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/inset-text/_mixin.scss) takes spacing unit 6, 30px from tablet and 20 on a phone ([`_spacing.scss`](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/settings/_spacing.scss)), against a 20 paragraph gap; it ships no figure. [GitHub's markdown](https://github.com/sindresorhus/github-markdown-css/blob/main/github-markdown.css) (5.9.0) gives a blockquote the paragraphs' 16 and a figure 1em above and below with 40 at each side; [USWDS's `usa-prose`](https://github.com/uswds/uswds/blob/develop/packages/usa-prose/src/styles/_usa-prose.scss) has no rule for either, so both take the 1em paragraph gap. So the larger gap, where a system sets one, is 1.3 to 1.6 times the paragraph gap, and in Tailwind it stays below the space above an h2 (48 and 56), so a quote or a figure does not read as a new section; none reviewed sets a larger gap after a figure than before it, and with margins collapsing the paragraph after takes the figure's gap.
- [strong] **No baseline grid.** CSS centres each line in its half-leading, so baselines do not sit on a grid ([Smashing, CSS baseline](https://www.smashingmagazine.com/2012/12/css-baseline-the-good-the-bad-and-the-ugly)), and snapping every block to whole body lines gives margins nobody can keep (an 18px/1.5 body with a 22px heading came to 6.9px below it in one specimen); [Zell Liew](https://zellwk.com/blog/web-typography-broken/): "Vertical Rhythm IS important. Following it to the pixel isn't." GitHub, USWDS, GOV.UK and Primer space from tokens. Larger gaps above headings are common, not universal: WordPress TT25 gives every block one 1.2rem gap.
- [moderate] **Tracking.** Track by size, in em, as in [typography](#typography). A face with optical sizes already spaces its display cut tighter (Inter Display's lowercase sidebearings are about 25% narrower than Inter's: the toolkit's own measurement of the 4.1 files), so tracking computed for the text cut is not applied again to it. State tracking per text style, rounded to half a percent (12px 0, 16px −1%, 22px −2%): a fitted formula's second decimal is invisible and cannot be kept. Inter's "dynamic metrics" formula was fitted to Inter 3 and withdrawn ([archived](https://d.rsms.me/inter-website/v3/dynmetrics/); the live page now returns 404); with Inter 4's `opsz` axis use `font-optical-sizing: auto` instead of a display family below its intended size. Where Figma has to draw what the browser does, ship the text and display cuts as static families and switch at a named size instead: Figma does not apply optical sizing, so the variable file would draw differently on each side.
- [moderate] **Code face.** Pick a monospace whose x-height matches the text face (x-height over units per em, the toolkit's own measurement: JetBrains Mono 0.550 against Inter 0.546; IBM Plex Mono 0.516; Source Code Pro 0.478) and turn programming ligatures off in prose, as [MDN](https://github.com/mdn/fred/blob/main/components/font/jetbrains-mono.css) does with Inter and JetBrains Mono. Blocks one step below the body, for columns (a mono face is wider); inline code at 1em when the x-heights match, so it sits level with the sentence. A tinted background on inline code is code-only: Figma cannot fill a text range.
- [moderate] **System fonts.** Apple's SF may not be self-hosted; `-apple-system, BlinkMacSystemFont` resolve only on Apple, `system-ui` gives every platform its own face. Products that care about one look serve their own face everywhere (Sketch, Framer and Figma, from their stylesheets, the toolkit's own reading in 2026-11: the system face appears only as a fallback); GitHub and Bootstrap use the system face everywhere. Mixing the two per platform is uncommon, and it gives two designs that wrap differently.

**Cases**
- A paragraph gap of one line at an 18px body comes to 27, off the spacing scale → take the nearest token (24).
- A content page's h3 sits 32 above against a 24 paragraph gap → it reads as a bold paragraph; give it a visibly larger step (40).
- Headings in a display cut with the text cut's tracking formula on top → spacing applied twice; drop the tracking below about 36px.
- A specimen whose margins are derived so each block fills whole body lines → fractional values nobody can maintain; space from the spacing tokens.
- A `Heading 2` Figma component with its 48 above baked in as padding, placed after a paragraph padded below → the paddings add where CSS margins would collapse, and Figma and the page disagree; pad tops only, or neither.

**Accessibility**
- [required] [1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html), as in [spacing scale and proximity](#spacing-scale-and-proximity): unitless line heights and no fixed heights on heading or code boxes. [1.4.8](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html) as in [typography](#typography). Spacing in rem follows the reader's default size ([1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)).

**Build**
- [strong] One prose container owns the flow (an element or custom element where styling classes are not used; code-standard rule 6): `* + *` takes the flow gap, `* + :is(h2, h3, h4)` the larger section gaps, and a heading's next sibling the smaller gap below it; the first child has none. GitHub's `.markdown-body`, USWDS `usa-prose`, Tailwind `prose` and Elastic's `EuiText` are this pattern; Atlassian, Polaris and Radix space UI text with layout components instead.
- [strong] In Figma text has no space-before setting: paragraph spacing applies only inside one text node, from its first character's style ([API](https://developers.figma.com/docs/plugins/api/properties/TextNode-paragraphspacing/), [staff reply](https://forum.figma.com/t/paragraph-spacing-settings-break-when-mixing-styles-in-single-text-block/35627/11)), and an auto-layout gap is one value per frame. Mirror the container with nested stacks: each heading and its content in a section frame with the small gap, sections in a parent with the large gap, both gaps bound to spacing variables ([EightShapes, space in design systems](https://medium.com/eightshapes-llc/188bcbae0d62)); optionally one "Prose" component whose slot holds the sections (slots reached general availability in the [2026-06-10 plugin update](https://developers.figma.com/docs/plugins/updates/2026/06/10/update/)). Parity then measures two gaps, not a margin per element. Avoid spacer layers, and padding on both sides of an element ([Hollick](https://typefully.com/DanHollick/oRrivx8MpmqH)): two paddings add where CSS margins would collapse.
- [moderate] **Top-only space per element is the other faithful mirror, for a flow whose order is not known in advance.** Prose CSS is single-direction: USWDS's `usa-prose` sets `* + * { margin-top: $theme-paragraph-margin-top; margin-bottom: 0; }` and a larger top before each heading ([`_usa-prose.scss`](https://github.com/uswds/uswds/blob/develop/packages/usa-prose/src/styles/_usa-prose.scss)); Every Layout's Stack is `* + * { margin-block-start }`, "only applied where the element is preceded by another element" ([Every Layout, Stack](https://every-layout.dev/layouts/stack/)); [CSS Wizardry](https://csswizardry.com/2012/06/single-direction-margin-declarations/) argues one direction throughout (commentary). A Figma text component carrying only a top padding, a `space above` variant per role and none on the first child, reproduces that exactly, since nothing collapses when only one side has space; USWDS's kit does it (next item). Choose by what the page knows: nested stacks where sections are drawn as groups, space above where an article's elements arrive in any order. Either way the space depends on the element, never on the pair: a gap is one value per frame, and a top padding cannot see its predecessor, so a rule like `p + h3` tighter than `h2 + h3` needs its own variant. Such a pair variant names the element straight above. For a heading, above can be nothing, text, or the heading one level up (its section's first sub-section, as Tailwind Typography's `h2 + *`, `h3 + *` and `h4 + *` set no space above, [`styles.js`](https://github.com/tailwindlabs/tailwindcss-typography/blob/main/src/styles.js)); a heading of its own or a higher rank straight above is an [empty section](../../code/html-semantics.md#headings-and-the-outline), valid HTML but discouraged, and one two or more levels up (an `h4` straight under an `h2`) is a skipped level, which the standard forbids. figma-standard rule 2 omits only the impossible, so a set drops the empty-section options by a ruling, not as impossible.
- [moderate] **No system read ships a heading-plus-body component in its Figma library; they stack separate text and let layout set the gap.** Atlassian: "use separate text components for each paragraph" and "manage paragraph spacing with the stack component"; in Figma, "paragraph spacing is set for body text styles only" ([Atlassian applying typography](https://atlassian.design/foundations/typography/applying-typography)). Polaris retired its code-only wrapper: TextContainer "was made redundant by the BlockStack component. Use BlockStack with `gap` values of 2, 4, and 5" ([Polaris TextContainer](https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/components/deprecated/text-container.mdx)). USWDS's kit, the one read whole, has one component per element (`USA Prose.h3`, `.h4`, `.h6`, `.intro`, `.body`), each carrying a top padding only: body 16 bound to `spacing/2`, h3 24 bound to `spacing/3`, intro 20 unbound (the toolkit's own reading of `uswds-design-kit-beta.fig` 3.0.0, [uswds-for-designers](https://github.com/uswds/uswds-for-designers), 2026-12), the space-above mirror of its single-direction CSS (above). A combined block appears only in marketing: Morningstar's Text Block is for "pairing multiple text styles together with a consistent padding on a section", with variants such as H2 + H3 + Body ([Morningstar Text Block](https://design.morningstar.com/systems/marketing/business-website/components/text-block)); whether it is in their Figma library was not read.
- [moderate] **Naming the prose pieces: element or role, with the level kept apart from the look.** Every system read whose code has heading and text components takes the element and the look as two choices: Polaris `as="h2" variant="headingLg"` ([`Text.tsx`](https://github.com/Shopify/polaris/blob/main/polaris-react/src/components/Text/Text.tsx)), Primer `Heading` `as` and `variant` ([Primer Heading](https://primer.style/product/components/heading/)), Atlassian `Heading` `size` with `as` overriding the level it implies ([Atlassian Heading](https://atlassian.design/components/heading/code)), and GOV.UK: "Use heading tags, such as `<h1>`, `<h2>` … Apply a heading class, such as `govuk-heading-l`, to style them visually" ([GOV.UK headings](https://design-system.service.gov.uk/styles/headings/)). Only prose containers style by element alone (USWDS `usa-prose`, Tailwind `prose`), and USWDS's kit names its pieces the same way (above). Figma's Simple Design System names by role (`TextHeading`, `TextTitlePage`), each with a default `elementType` the code may change and Figma does not show ([SDS Text](https://github.com/figma/sds/tree/main/src/figma/primitives/text)). So a set named by element (h2, p) matches a prose container one to one and can carry level-dependent space, but ties size to level; one named by role (heading, body) lets one set serve any level, and the level then has to come from somewhere else (a Level axis or the code). Either way the text style inside is named by role and size ([typography](#typography)), never by tag.
- [weak] Detail: [figma handoff: text styles to type tokens](../../code/figma-handoff.md#text-styles-to-type-tokens).

**Check**
- *Script:* could assert, per heading in a prose container, space above > space below and space above > the paragraph gap; that line heights are unitless; that every rendered size is on the published list.
- *Judgement:* does a sub-heading read as the start of a new part, and the paragraph under it as its own?

**Sources:** researched 2026-11; the systems' source files as linked. Prose component naming read 2026-12-10 from Polaris, Primer, Atlassian, GOV.UK and Figma's SDS as linked; Material 3 and Carbon name type roles only and ship no prose component. Measurements marked as the toolkit's own were taken from the font files and live pages at that date. Butterick spaces paragraphs under one line, Rutter and WebKit at one line; Better Web Type's article and its Gutenberg framework give different heading multipliers; WordPress and Furo use one uniform gap where most use larger gaps above headings. Unverified, because their CSS sits in bundles or the pages refused: the Guardian, NYT, BBC GEL, Medium, Stripe and Microsoft Learn, and the Figma libraries of GOV.UK, Material 3, Carbon, Primer, Fluent 2, Spectrum, Elastic and NHS.UK (community files refuse a script; none of their docs or repositories names a heading-plus-body component, researched 2026-12).

---

## Colour roles and semantics

**What good looks like**
- [strong] Components use role tokens (text, background, border, icon by meaning), never palette steps.
- [moderate] Each status colour means one thing and appears only for that meaning.
- [required] Under [WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), a status has a word or an icon too.
- [weak] The accent marks action; neutral greys carry the rest.

**How**
- [strong] Two layers: a raw palette, and roles named by category and meaning, the grammar [Atlassian](https://atlassian.design/foundations/color) uses (`color.<category>.<role>[.<variant>][.<state>]`). Components bind only to roles. Token tiers and generation: [tokens and theming in code](../../code/tokens.md).
- [moderate] Status roles: danger, warning, success, information, plus neutral. [Apple](https://developer.apple.com/design/human-interface-guidelines/color): "Avoid using the same color to mean different things." A red used for a brand flourish and for errors breaks both.
- [required] Every status colour's second cue for [WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) is an icon of its own shape, a word ("Error", "Missing"), a pattern or a position.
- [required] Links in running text carry an underline; colour alone needs a measured 3:1 against surrounding text ([G183](https://www.w3.org/WAI/WCAG22/Techniques/general/G183)), and an underline needs nothing.
- [weak] The use of colour in emphasis is a budget (see *Emphasis*); the use of colour in charts has its own palette ([data visualisation: colour by job](../patterns/data-visualisation.md#colour-by-job)).

**Cases**
- A status column shows coloured dots only → add the word, or an icon per status; colour can stay as the faster cue.
- A component's fill is `blue-600` → bind it to the role it serves; a palette step survives neither a rebrand nor a dark theme (figma-standard rule 28 for which role a fill takes).
- Success green is used for a "New" badge → a different role (information or neutral); green now means success everywhere.
- A text token is applied to a background → a finding on Figma (figma-standard rule 28) and in CSS; use the background role.
- An error message is red text only → add an icon and the word "Error" or a sentence that says it is one.

**Accessibility**
- [required] [1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) (A) applies to every colour role.
- [required] [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) (AA) for text, unrounded; [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (AA) for borders, icons and state indicators. Component text: figma-standard rule 32.

**Build**
- [required] Components read semantic role tokens only, never primitives ([tokens: three tiers](../../code/tokens.md#three-tiers)); tokens follow code-standard rule 23 (toolkit-standard §D 23).
- [required] For [1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), a status carries its word or an icon in markup; links in running text keep `text-decoration: underline`. Colour functions: [CSS architecture: modern colour](../../code/css-architecture.md#modern-colour).

**Check**
- *Script:* could flag fills and text bound to raw values or palette steps, role tokens on the wrong property, contrast of each text and icon role against each surface in every theme, and a status element with no text or icon. figma-components-audit already checks text contrast in a component (figma-standard rule 32).
- *Judgement:* is each role used for its meaning, and is the second cue understandable on its own?

**Sources:** Atlassian, Fluent, Carbon, GOV.UK and Apple agree on roles. Carbon asks 4.5:1 for icons, stricter than WCAG's 3:1; WCAG's 3:1 is the floor, and Carbon's 4.5:1 is the figure for an icon that stands in for text. How systems name these roles in tokens, word by word, is [token-taxonomy: role and status words](../../code/token-taxonomy.md#role-and-status-words).

---

## Theming and dark mode

**What good looks like**
- [moderate] One set of role tokens, with a designed value per theme.
- [moderate] Dark surfaces get lighter as they rise; shadows are not relied on in dark.
- [required] Contrast is measured in every theme, not inferred from the light one (WCAG 1.4.3).
- [weak] Images and illustrations are checked, and given a dark asset where they fail.

**How**
- [weak] Theme by value, never by name: [Carbon](https://carbondesignsystem.com/elements/themes/overview/), "Each theme shares the same variables and roles, with only the value changing".
- [weak] Design the dark values. [Apple](https://developer.apple.com/design/human-interface-guidelines/dark-mode): dark colours "aren't necessarily inversions of their light counterparts"; contrast "no lower than 4.5:1", striving for 7:1 in small text.
- [weak] Elevation in dark: [surfaces and elevation levels](#surfaces-and-elevation-levels).
- [weak] Saturated status colours usually need a lighter step in dark to keep contrast; check each, since a hue that passes on white can fail on near-black. The accent's dark value is [*One accent across light and dark*](#one-accent-across-light-and-dark).
- [strong] **Write the dark ladder on its own, ascending, and the order as a position.** Every system read climbs lighter in dark, but light modes disagree: Material's light containers darken as they rise, Carbon's White theme alternates `#FFFFFF` and `#F4F4F4`, Atlassian stays white. A dark set mapped from the light one inherits that convention: Carbon White's `background` and `layer-02` are both `#FFFFFF`, map to one dark value, and the card vanishes. Say `one up from its container`, never `lighter`.
- [moderate] **One dark theme unless people ask for a second.** Carbon asks a product for one light and one dark. Primer ships `dark-dimmed` beside `dark` (page `#212830` against `#0d1117`), and there its overlay sits above the page where `dark`'s sits below ([surfaces](#surfaces-and-elevation-levels)). A second dark theme is a second ladder, its own overlay decision and its own contrast run.
- [weak] **Adaptive, fixed and inverse roles.** Most roles change per mode. A colour that must stay the same in both is a fixed role family with its own on-colours, as Material's `primaryFixed`, `onPrimaryFixed` and `onPrimaryFixedVariant` (tones 90, 10 and 30 in both schemes), never a raw hex in one component, and its pairs are measured in both modes. A light fixed surface is the brightest thing on a dark page (`#EADDFF` on `#141218` is 14.42:1), so keep it small. Inverse does the opposite of the theme ([surfaces](#surfaces-and-elevation-levels)).
- [moderate] **A region that keeps one scheme is a theme scope, not hard-coded colours.** A video player, a code block, a dark hero, a document preview that stays white: the region's root takes the other theme (`data-theme="dark"` with `color-scheme: dark`; in Figma, the mode applied to the frame; Carbon's `<Theme>`), so every link, field and focus ring inside resolves correctly. Apple allows a permanently dark appearance for immersive media; Carbon calls this inline theming. code-standard rule 53's build serves a dark scope only: it writes Light on `:root` alone, so a `[data-theme="light"]` region inside a dark page keeps the dark values until the project also writes Light under that attribute, which goes beyond code-standard rule 53 ([tokens: themes and modes](../../code/tokens.md#themes-and-modes)).
- [weak] An always-dark region on a dark page loses its edge (`#000` on `#0d1117` is 1.11:1), so it takes a border that shows only when the page is dark too; an always-light region in a dark page is softened or framed.
- [moderate] **Overrides are whole themes on a scope, never single colours, and each platform's scope stops somewhere.** A portal appends a menu to `body`, outside the scoped region. A UIKit child view controller's views don't inherit `overrideUserInterfaceStyle`. SwiftUI's `preferredColorScheme` flows up to the enclosing sheet or window, where `.environment(\.colorScheme, …)` stays on the view. A Figma component on Auto with no moded ancestor takes the collection's default. `prefers-color-scheme` and `<picture>` read the person's setting, not the scope.
- [required] In a Figma file, draw at least one screen in each mode before handoff; a pair that passes in Light can fail in Dark and nobody sees it (figma-standard rule 32).
- [required] Code side: how themes are written is code-standard rule 53; native controls follow through code-standard rule 16.

**Cases**
- A dark theme made by inverting the palette → muddy surfaces and reversed depth; redesign the surface steps so raised layers are lighter.
- A card separated only by a shadow → invisible in dark and in forced colours; give it a surface step or a border.
- The brand blue primary button is unreadable on dark → a dark-mode value for the accent role with measured contrast for its label.
- A logo PNG with dark text on a transparent background → a dark asset, or a version that works on both.
- A token has a light value and no dark one → a finding before it ships; every role has every mode.
- A light brand hue (yellow, amber, lime) as the primary solid → its label takes the ramp's dark end, not white: white on a vivid yellow measures under 2:1 (1.4.3). The pairing is measured per mode, never copied from a darker brand (figma-standard rule 47).
- The same yellow solid in dark mode → keep it bright, at the ramp's light end (rest, hover and press on three adjacent light steps), with the label on the canvas step. The light-mode step number lands on a dark brown in the dark ramp and loses the button against the canvas (1.31:1 in one run).
- A yellow fill as a progress bar or a track indicator on white → a darker step of the hue in light mode: 1.4.11 asks 3:1 of a graphic that conveys state, and the brand step `#F7D84A` gives 1.4:1 on white. The brand step is fine in dark, where it is the light end.
- A yellow selection bar on a selected menu item → decorative when the item also changes weight or carries `aria-current`; the second cue meets 1.4.1, so the bar may stay at brand brightness instead of being darkened for 3:1.
- A hero hard-coded `background: #111; color: #fff` on a light page → its links keep the light link colour (Primer's `#0969da` is 3.64:1 on `#111111`); scope it dark and they take the dark one (`#4493f8`, 6.09:1).
- A menu opened from a button inside a dark-scoped hero renders white → it was portalled to `body`; the portal copies the trigger's theme.
- A brand banner on a container role turns deep purple in dark and the team asks for it to stay the same → a fixed role with its on-colours, with the secondary text and outline button inside it measured in dark as well.

**Accessibility**
- [required] [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) in each theme.

**Build**
- [required] Light and Dark are written per code-standard rule 53.
- [required] Native controls follow code-standard rule 16; an image that fails in dark gets its own asset, swapped by the same theme switch.
- [weak] Detail: [tokens: themes and modes](../../code/tokens.md#themes-and-modes) and [accessibility: reduced motion and colour scheme in code](../../code/accessibility.md#reduced-motion-and-colour-scheme-in-code).
- [weak] A scoped dark region is `[data-theme="dark"]` plus `color-scheme: dark` on its root; code-standard rule 53's dark selector already matches any element, as Primer's do. A light scope needs a `[data-theme="light"]` block code-standard rule 53 does not write ([tokens: themes and modes](../../code/tokens.md#themes-and-modes)). A portalled surface (menu, tooltip, dialog) copies its trigger's theme attribute onto its own root.
- [weak] Where the product has a theme toggle or scoped regions, an image swap follows the theme attribute (`[data-theme="dark"] .logo-light { display: none }`), not a `prefers-color-scheme` source; an icon or logo drawn as SVG in `currentColor` needs no second asset.

**Check**
- *Script:* could measure contrast of every text, icon and boundary pair per theme, that every colour token has a value per mode, and that surface lightness rises with elevation in dark. figma-standard rule 32 is checked by figma-components-audit for text in the mode each variant resolves to. Could list every scoped region against the page in both modes, and open every portalled surface from inside a scoped region.
- *Judgement:* does the dark theme look designed: depth readable, status colours distinct, imagery intact?

**Sources:** Apple, Carbon and Atlassian agree. Apple's 7:1 for small text is a goal; WCAG AA is the floor. Ladders from [`@carbon/themes` 11.85.0](https://cdn.jsdelivr.net/npm/@carbon/themes@11.85.0/lib/index.js) and [Material Web tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-color.scss); fixed roles from [material-color-utilities `color_spec_2021.ts`](https://github.com/material-foundation/material-color-utilities/blob/main/typescript/dynamiccolor/color_spec_2021.ts); dimmed from [`@primer/primitives` 11.10.0 `dark-dimmed.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/themes/dark-dimmed.css); scopes from [Carbon colour usage](https://carbondesignsystem.com/elements/color/usage/) (inline theming), [UIKit `overrideUserInterfaceStyle`](https://developer.apple.com/documentation/uikit/uiview/overrideuserinterfacestyle), [SwiftUI `preferredColorScheme(_:)`](https://developer.apple.com/documentation/swiftui/view/preferredcolorscheme%28_:%29), [MDN `light-dark()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/light-dark) and [Figma, modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables). Fixed roles are Material's alone; the portal and image-swap rules follow from how inheritance and media queries work, not from a system's documentation.

---

## One accent across light and dark

How the accent stays the same colour to the eye when the theme flips. Theme machinery is [*Theming and dark mode*](#theming-and-dark-mode).

**What good looks like**
- [strong] **The accent keeps its hue between themes; the dark value is lighter and less saturated.** In OKLCH, computed from the published values: Primer `#0969da` → `#4493f8`, hue 257.5° → 255.9°, L 0.54 → 0.66, chroma 0.19 → 0.17 ([Primer light](https://unpkg.com/@primer/primitives@11.10.0/dist/css/functional/themes/light.css), [dark](https://unpkg.com/@primer/primitives@11.10.0/dist/css/functional/themes/dark.css)); Atlassian brand `#1868DB` → `#669DF1`, 259.0° → 258.6°, L 0.54 → 0.70, chroma 0.19 → 0.14 ([Atlassian light](https://unpkg.com/@atlaskit/tokens@20.11.0/dist/cjs/artifacts/themes/atlassian-light.js), [dark](https://unpkg.com/@atlaskit/tokens@20.11.0/dist/cjs/artifacts/themes/atlassian-dark.js)); Carbon link `#0f62fe` → `#78a9ff`, 262.0° → 261.1°, L 0.56 → 0.74, chroma 0.24 → 0.14 ([Carbon themes](https://unpkg.com/@carbon/themes@11.85.0/scss/generated/_themes.scss)); Material maps primary to tone 40 in light and 80 in dark, `s.isDark ? 80 : 40` ([Material color spec 2021](https://raw.githubusercontent.com/material-foundation/material-color-utilities/main/typescript/dynamiccolor/color_spec_2021.ts)).
- [contested] **The solid accent fill: lightened in dark, or one value in both.** Primer, Atlassian and Material lighten it (above); Carbon's primary button is `blue.60` (`#0f62fe`) in the dark theme as in white ([Carbon g100 button tokens](https://unpkg.com/@carbon/themes@11.86.0/tokens/themes/g100/button.tokens.json)), and Radix's step 9 is one value in both, "the purest step" ([Radix colors](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale)). The project decides.
- [contested] **The label on that fill: white in both, or dark in dark.** Primer keeps white on a darker `#1f6feb` and Carbon keeps white; Atlassian puts `#1F1F21` on `#669DF1` and Material flips `on-primary` from tone 100 to tone 20 (sources above). Measure, then decide.

**How**
- [moderate] **Pair the steps by mirror or by tone.** Atlassian: "if a button color is 700 in light theme, it will be 400 in dark theme… it may not work for all use cases" ([Atlassian color palette](https://atlassian.design/foundations/color/color-palette)); Material: "a difference of 40 in tone guarantees a WCAG contrast ratio ≥ 3.0; a difference of 50 in tone guarantees a contrast ratio ≥ 4.5" ([Material contrast for accessibility](https://github.com/material-foundation/material-color-utilities/blob/main/concepts/contrast_for_accessibility.md)).
- [weak] **Work in OKLCH.** CSS Color 4: OKLCh has "improved hue linearity, hue uniformity, and chroma uniformity compared to CIE LCH" ([CSS Color 4](https://www.w3.org/TR/css-color-4/)); a hue held there holds to the eye.

**Cases**
- A light accent `#8f4100` reads brown and the dark `#f17300` reads orange, so the primary button changes character → in OKLCH they share hue (50.3°, 50.6°) but chroma rises 0.12 → 0.18 as L rises 0.47 → 0.69, the opposite of the systems above; bring the pair's chroma and lightness into the pattern above, or keep one solid in both themes (contested).

**Accessibility**
- [required] [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) for accent text on each theme's page and for the label on a solid accent in each theme; [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) for an accent boundary or icon.

**Build**
- [required] One accent role token, its themes per code-standard rule 53 (*Theming and dark mode*'s Build).

**Check**
- *Script:* could convert the accent's value in each theme to OKLCH and report Δhue, ΔL and Δchroma; flag a hue shift over 5° or a chroma rise in dark (both the pattern above, not a standard); measure accent text and the solid's label in each theme.
- *Judgement:* side by side, do the two primary buttons look like one brand?

**Sources:** Primer, Atlassian, Carbon, Material and Radix token values, read raw; CSS Color 4. OKLCH values and ratios are computed here from the published hex. Not found: a primary source on hue shift with lightness (Helmholtz–Kohlrausch).

---

## Surfaces and elevation levels

Which fill each surface takes (the page, a sidebar, a card, a menu or popover, a toast, a dialog, an input) and how that changes between light and dark: four named levels and a scrim. In dark a layer further forward is lighter; in light a forward layer stays white and its shadow and border carry the depth. It extends [theming and dark mode](#theming-and-dark-mode) and [elevation, borders, radius and shape](#elevation-borders-radius-and-shape) and restates neither; choosing between a dialog, drawer, popover or toast is [dialogs](../patterns/dialogs.md)'s job, the token mechanism [tokens: themes and modes](../../code/tokens.md).

**What good looks like**
- [strong] Four surface levels and one scrim, each a named role token with a value per theme: `surface-sunken`, `surface-page`, `surface-raised`, `surface-overlay`, and `scrim`. Each level also has a `-hover` and a `-pressed` value.
- [moderate] Every surface takes its level from what it is (table below), never from what happens to look right on one screen.
- [strong] In dark, the lightness rises one step per level: sunken < page < raised < overlay. In light, raised and overlay are both white. Only the shadow and the border tell them apart.
- [moderate] A floating surface never shares a fill with anything it can open over.
- [contested] **The page's polarity is chosen once per product.** Grey page with white cards (Polaris `bg` `#F1F1F1` under a white `bg-surface`, Ant Design's `colorBgLayout` `#f5f5f5` under a white `colorBgContainer`, Carbon Gray 10) and white page with grey wells (Carbon White, Material 3, Atlassian, Primer) both ship at scale, and Carbon ships both as themes. Grey-page gives card content the brightest white and pushes everything into cards; white-page keeps tables and prose on the page at full contrast and puts every light-grey part inside a well at risk (*Accessibility*). The table below is white-page; a grey-page product sets `surface-page` grey and `surface-raised` white. Pick by where the densest content lives, and write it in the context document as one sentence.

| Level | What goes on it | Dark | Light | Edge |
|---|---|---|---|---|
| `surface-sunken` | Wells under the page: code blocks, a preview stage, kanban columns, an inset table area, text inputs and selects | page − 1 step | page − 1 step (a light grey) | inputs: a control border at 3:1 |
| `surface-page` | The page canvas and the chrome docked to it: masthead, a docked sidebar, a toolbar | the darkest working level, never `#000` | white, or a near-white | a hairline between chrome and work |
| `surface-raised` | Cards, panels and table containers in the flow of the page; a sticky header over scrolled content | page + 1 step | white | a hairline, or a resting shadow |
| `surface-overlay` | Everything that floats over other UI: menus, popovers, rich tooltips, toasts, dialogs, a drawer laid over the page, a dragged item | page + 2 steps | white | a floating shadow **and** a border |
| `scrim` | The backdrop behind a modal dialog or modal drawer | black at 50–60% | ink at 30–50% | none |

**How**
- [strong] **One step in dark is about 0.03–0.04 OKLCH lightness.** The sources cluster there. Material 3's dark containers sit at HCT tones 6 → 10 → 12 → 17 → 22, which is OKLCH L ≈ 0.19 → 0.22 → 0.24 → 0.29 → 0.33. Atlassian's sunken → default → raised → overlay is `#18191A` → `#1F1F21` → `#242528` → `#2B2C2F`, or L ≈ 0.213 → 0.240 → 0.265 → 0.293, steps of about 0.025–0.03. Primer lifts its card from default `#0d1117` to muted `#151b23`, L ≈ 0.18 → 0.22, and sinks its overlay (below). Carbon's Gray 100 is the outlier, about 0.08 a layer (`#161616` → `#262626` → `#393939` → `#525252`), each layer holding fields of its own: the direction is settled, the step size is a local decision. Material 2's white overlay runs from 0% at 0dp to 16% at 24dp, `#121212` → about `#383838`, L 0.18 → 0.34 across ten levels. A step under 0.02 is lost on a dim screen. A step over 0.06 makes cards look like holes in reverse. Keep the whole climb from page to overlay to about 0.06, as Atlassian's 0.053 does. A toolkit dialog set 0.083 above its page (`#1f2229` on `#0e0f13`) was judged too light: it glowed against the page, and the sunken fields inside it, 0.12 below the dialog, read as black holes. The toolkit's sites now climb 0.058, with fields 0.077 below the dialog.
- [moderate] **Derive the levels from the neutral ramp, don't pick them.** Take the project's neutral ramp (the [oklch-color-scale-system](../../../skills/oklch-color-scale-system/) skill's grey mode, or Radix's 12 steps). In dark, `surface-page` is step 1, `surface-raised` step 2, `surface-overlay` step 3, and each `-hover` is the next step up. Radix assigns steps 1–2 to "App background" and "Subtle background" ([Radix understanding the scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale)), step 3 to a component's background, 4 to hover and 5 to pressed. `surface-sunken` sits one step below page. When a ramp has no room below step 1, it takes the page's L − 0.03 at the same hue and chroma.
- [weak] **A worked neutral** (hue 265, chroma 0.008), for scale only. Take the project's ramp, not these values:

  | Level | Dark OKLCH | ≈ hex | Light OKLCH | ≈ hex |
  |---|---|---|---|---|
  | sunken | `oklch(0.15 0.008 265)` | `#090b0f` | `oklch(0.965 0.005 265)` | `#f2f3f6` |
  | page | `oklch(0.18 0.008 265)` | `#101215` | `oklch(0.985 0.003 265)` | `#f8f9fa` |
  | raised | `oklch(0.21 0.008 265)` | `#16181c` | `oklch(1 0 0)` | `#ffffff` |
  | overlay | `oklch(0.24 0.008 265)` | `#1d1f23` | `oklch(1 0 0)` | `#ffffff` |
  | overlay-hover | `oklch(0.28 0.008 265)` | `#27292d` | `oklch(0.955 0.005 265)` | `#eef0f3` |

- [contested] **Never pure black for the page, with one exception.** Material 2: dark grey "rather than black", because "it's easier to see shadows on grey", and dark grey "surfaces also reduce eye strain" ([Material 2 dark theme](https://m2.material.io/design/color/dark-theme.html)). Its baseline is `#121212`. The exception is Apple, whose iOS base `systemBackground` is black. There, elevation comes only from the "elevated" set of backgrounds ([Apple Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)). The system switches a popover or sheet "from base to elevated" (Apple Dark Mode) when it comes forward. On the web, Material and Atlassian keep the page off black (`#121212`, `#1F1F21`), so a shadow and a sunken well still have somewhere darker to go.
- [moderate] **Light mode carries depth with shadow and border, not lightness.** Atlassian's light `surface`, `surface-raised` and `surface-overlay` are all `#FFFFFF`, and only `surface-sunken` differs (`#F8F8F8`). shadcn's light `--background`, `--card` and `--popover` are all `oklch(1 0 0)`, while dark gives card and popover `oklch(0.205 0 0)` on a `oklch(0.145 0 0)` page. If the light page is a near-white grey, raised can be one step lighter (white). Overlay cannot go lighter than white, so its shadow does the work.
- [moderate] **Shadows are kept in dark, only made darker and bordered.** Atlassian: "Shadows can be harder to see in dark mode, so dark mode elevations also rely on different surface colors" ([Atlassian elevation](https://atlassian.design/foundations/elevation)). Raised and overlay still pair with their shadow tokens. Primer's dark resting shadow is `0 3px 6px #010409cc` (80% near-black), against 12% in light. Its dark floating shadow opens with a `0 0 0 1px #3d444d` ring, which is a border. Atlassian's dark overlay shadow does the same with a `0 0 0 1px #BDBDBD1F` ring, a light grey at 12%. A shadow at 15–25% black, the usual light value, does not show on an L 0.18 page. Use 50–80% in dark, or drop it and rely on the step plus the border.
- [moderate] **A border on every overlay, in both themes.** In dark the border can be a light alpha: shadcn uses `oklch(1 0 0 / 10%)` for borders and `/ 15%` for inputs, and Primer's overlay border is `#3d444db3`. Forced colours drop shadows and fills but keep borders, so the border is what still outlines a menu there.
- [strong] **The scrim darkens. The dialog's lift does the separating.** Material 3's scrim is black at 0.32. Atlassian's `blanket` is `#050C1F75` (46%) in light and `#10121499` (60%) in dark. Primer's backdrop is `#c8d1da66` in light and `#21283066` in dark, a translucent grey rather than black. A black scrim over a near-black page changes little. In dark, the dialog has to be at overlay level, lighter than anything behind it, and the scrim only quiets the page. Take 50–60% in dark so a raised card behind it does not compete with the dialog.
- [moderate] **A sidebar is chrome, not a card.** A docked sidebar sits at `surface-page` with a hairline against the work. Material 3's standard (docked) navigation drawer is `surface`, the page colour. Its modal drawer, which lies over content, is `surface-container-low` at elevation level 1 with a scrim. Radix: sidebars and cards take steps 1–2 with a step-6 border. shadcn's `--sidebar` sits between page and card in both themes: `oklch(0.985 0 0)` on a white page in light, and the card value `oklch(0.205 0 0)` in dark. A dense tool may put its chrome one step off the work, lighter or darker ([visual: quiet chrome](#quiet-chrome-in-a-dense-tool)). Whatever the sidebar takes, a card or a menu inside it must be a level above it. A drawer that slides over the page is an overlay, with a scrim if it is modal.
- [contested] **Inputs go one level down, or up.** Primer and GitHub sink fields: a dark input is `bgColor-default` (`#0d1117`) inside a card (`#151b23`). Material 3's filled text field instead takes `surface-container-highest` (tone 22), lighter than the dialog it sits in. Either way the field's border, not its fill, has to meet 3:1.
- [strong] **"Surface" and "overlay" are not portable words.** Material's `surface` is the page, Polaris's `bg-surface` the card, Radix's `--color-surface` a text field's fill, GOV.UK's `surface-background` a component on its own palette; "overlay" is a floating surface in Atlassian and Primer and the scrim in Radix and Carbon. Name the levels by role, say what each covers, and check a borrowed name's meaning before mapping it.
- [moderate] **A nested surface steps up in dark and alternates in light.** In dark it takes the next step up. In light there is nothing above white, so Carbon White (`#ffffff`, `layer-01` `#f4f4f4`, `layer-02` `#ffffff`) and Spectrum (`#ffffff`, `#f8f8f8`, `#ffffff`) bounce between two values; only the edge with the level directly around it is seen. Keep light nesting to two levels. A well sits on the page, never inside a raised or overlay surface ([Atlassian](https://atlassian.design/foundations/elevation)).
- [moderate] **A component whose fill changes with depth reads its container, not a prop.** Carbon v10's `light` prop, set on every `Dropdown` on a grey layer, was removed in v11 for `<Layer>` and contextual tokens (`$layer`, `$field`, resolved by nesting depth in code; numbered `layer-01` and `field-01` sets in design files, a field one layer above its container). Atlassian's `Box` publishes the parent's fill as `utility.elevation.surface.current`. In Figma, a "Surface" collection with a mode per level is set on the container frame and the children stay on Auto. Use it when three or more levels are in real use or a component's whole fill changes with depth (a filled field); otherwise the fixed-contrast colours under *Accessibility* are cheaper.
- [moderate] **Each level's hover differs from its own rest.** Atlassian ships one per level: in light, `surface`, `raised` and `overlay` all hover at `#F0F1F2` and press at `#DDDEE1`; in dark each hover lands on the next level's rest (`surface.hovered` and `raised` are both `#242528`). One translucent hover serves every level instead (Carbon's `background-hover`, `rgba(141, 141, 141, 0.12)`, `0.16` in dark; [interaction](interaction.md#interaction-states)). Where a hover equals the next level's rest, a hovered row beside a resting card reads as a card.
- [moderate] **A selected item on a track lifts in dark with a lighter fill and a 1px edge.** The selected thumb of a segmented control or pill tabs takes a step above its track, and four of six systems read add a 1px light edge. Primer's knob is `#262c36` on a `#010409` track with a `#3d444d` border in both themes ([SegmentedControl.module.css](https://github.com/primer/react/blob/main/packages/react/src/SegmentedControl/SegmentedControl.module.css), [primitives dark.css](https://unpkg.com/@primer/primitives@11.10.0/dist/css/functional/themes/dark.css)). shadcn adds a border only in dark (`dark:data-[state=active]:border-input` and `bg-input/30`, white at 15% and about 4.5%; [tabs.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/tabs.tsx)), and an open issue proposes the stronger `border-muted-foreground` for that edge ([#9356](https://github.com/shadcn-ui/ui/issues/9356)). Radix fills it with `--gray-a3` and keeps a shadow whose ring is `--gray-a6` and whose black rises from `a1` to `a5`–`a6` in dark ([segmented-control.css](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/segmented-control.css), [shadow.css](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/styles/tokens/shadow.css)). Ant Design steps `#000` to `#1f1f1f` and turns its shadow colour white at 0.2 in dark, so the shadow nearly vanishes ([segmented style](https://github.com/ant-design/ant-design/blob/master/components/segmented/style/index.ts), [dark colors.ts](https://github.com/ant-design/ant-design/blob/master/components/theme/themes/dark/colors.ts)). The counter-examples are Carbon, whose selected switch inverts to `$layer-selected-inverse` (`#f4f4f4` in g100; [_content-switcher.scss](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/content-switcher/_content-switcher.scss)), and Material 3, flat `secondary-container` with an outline on every segment ([outlined segmented button tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/latest/sass/_md-comp-outlined-segmented-button.scss)). None of the six ships a top light highlight (`inset 0 1px 0` white) on the selected item; Apple, Fluent, Atlassian and Geist were not read.
- [contested] **A dark overlay lifts, or sinks with a ring.** Atlassian lifts its overlay to the top of the ladder (`#2B2C2F` over raised `#242528`). Primer moved its dark `overlay-bgColor` from `#151b23` to `#010409`, below its `#0d1117` page, in June 2025, because a selected row (muted) inside a muted overlay vanished ([PR #1220](https://github.com/primer/primitives/pull/1220)); its `dark-dimmed` still lifts (`#2a313c` on `#212830`). A lifted overlay has one step left for hover and selection before it glows; Primer's reason to sink is layered content (selected rows) inside the overlay. Either way a ring or border carries the edge.
- [weak] **An elevated context remaps the same tokens.** Apple resolves one set of backgrounds per `userInterfaceLevel`: in dark, `systemBackground` is black at base and the elevated grey in a sheet, popover or alert, and every cell inside moves up with it. On the web, a scope on the dialog root redefines the surface properties one step up (`[data-level="elevated"] { --surface-page: …; }`), so nested content follows without a second token set.
- [moderate] **A sticky header changes level when content scrolls under it.** At rest it is the page colour with no edge; scrolled, the raised fill and a hairline or shadow. Material's top app bar goes from `Surface` at `Level0` to `OnScrollContainerColor` `SurfaceContainer` at `Level2`; UIKit's `scrollEdgeAppearance` (transparent while content's edge meets the bar) gives way to the standard appearance once content scrolls beneath. The design file draws both states.
- [strong] **Inverse is a role, not a level.** Dark on a light page and light on a dark one, for the one or two components whose job is to interrupt briefly: the plain tooltip and the snackbar or toast. Every system read ships it: Material `inverse-surface`, Carbon `background-inverse` (`#393939` light, `#f4f4f4` dark), Primer's tooltip on `bgColor-emphasis`, Polaris `bg-surface-inverse`, Fluent `colorNeutralBackgroundInverted`, Ant Design `colorBgSpotlight`. It has its own text and action tokens (Material's `inverse-primary`: a brand-blue "Undo" that reads on white often fails on the inverse grey), and it never stacks, nests or gets a hover ladder. A neutral toast may stay `surface-overlay`; a rich tooltip with a title and actions goes back to the overlay (Material: `surface-container`). Banners and promos don't take it: a page with three inverse elements has no loudest one.

**Cases**
- A dark menu, popover or toast has the same fill as the card or sidebar it opens from, and a 15% black shadow → it reads as a hole in the card. Move it to `surface-overlay` with a dark-strength shadow and a border.
- A dialog at the card colour over a page full of cards → in dark the dialog is the same grey as the cards behind the scrim. Use `surface-overlay` for the dialog and 50–60% for the scrim.
- A mobile nav dropdown painted with the page colour, the lowest working level, while it hangs over content → `surface-overlay`.
- Cards inside a sidebar that has the card colour → the cards disappear in dark and keep only their hairline. Either the sidebar goes to `surface-page` or the cards go one level above it.
- A dark theme made by inverting the light ramp → raised layers end up darker than the page and depth reverses. Re-derive the levels from the dark ramp ([visual](#theming-and-dark-mode)).
- Material 3 light containers get *darker* as they rise (`surface-container-lowest` 100 → `highest` 90, so a dialog at `high` is tone 92 on a tone-98 page) → M3 couples container roles to emphasis, not elevation, and gives light-mode depth to shadow. Don't copy the light container tones as an elevation ladder.
- A secondary-text colour that passes on the page fails on a hovered menu item → measure the softest text on the highest level's hover state (below).
- A stepper's upcoming circles and line at `#e8e8e8` sit inside a `#f0f0f0` card → 1.08:1, gone (1.23:1 on white already failed 3:1); give them a ring measured against the greyest surface, or a translucent neutral.
- A Material 3 menu opens from a field in a dialog in dark → the menu (`surfaceContainer`, `#211F26`) is darker than the dialog (`surfaceContainerHigh`, `#2B2930`), 1.13:1: container roles are set per component, not per position, so check each floating role against what it opens over and border it.
- A sticky header carries a shadow at the top of the page, where nothing is under it → it floats over empty space; lift it only once content scrolls under.

**Accessibility**
- [required] **Text on every level, in every state.** [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) is measured against the lightest dark ground a text role can sit on, which is `surface-overlay-hover`, not the page. Raising the levels in dark lowers text contrast on each. In the worked neutral, a muted text at OKLCH L ≈ 0.62 gets 5.2:1 on the page but 4.0:1 on overlay-hover, a fail. The softest text role needs L ≥ about 0.66 in dark. Material 2 sets the bar for body text at 15.8:1 on its highest (24dp) surface, for white at 87%.
- [required] **Boundaries.** [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) applies to an input's border against the level it sits on. A surface step of 0.03 L is about 1.06:1, so it never carries a control's edge alone.
- [moderate] **Halation and pure white.** Light text on near-black can appear to bleed for some readers, astigmatism especially, and Material and Apple both soften the extremes. Material 2's dark grey page and 87% white body text (60% medium, 38% disabled) do this. Apple: "Soften the color of white backgrounds" in content images ([Apple Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)), and "consider making content fully bright only when the rest of the visual context is also bright" ([Apple colour](https://developer.apple.com/design/human-interface-guidelines/color)). Keep body text off pure `#fff` on a dark page (L 0.92–0.95 is enough) and keep the page off `#000`.
- [strong] **Forced colours.** Fills and shadows are replaced. Only a border survives to outline a menu, popover, toast or dialog, which is why every overlay keeps one.
- [moderate] **Increase Contrast.** Apple and Material 3 both widen the steps under a contrast setting: M3's dark `surface-container-high` goes from tone 17 to 25, and `surface-bright` from 24 to 34. Primer's `dark-high-contrast` goes the other way: page, inset and overlay all `#010409`, every edge a `#b7bdc8` border (10.88:1). A `prefers-contrast: more` branch widens the level steps or flattens them behind strong borders, never neither. Apple asks for Dark Mode to be tested with Increase Contrast and Reduce Transparency, separately and together.
- [required] **A part that shows state meets 3:1 on every surface it can land on** ([1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)): a track, an empty step circle, a toggle's off state, a field fill that identifies the field. A light grey chosen one step darker than white disappears on a surface one step darker than white. Measure it against the greyest light surface and the lightest dark one, and draw empty states as outlines. Carbon's `toggleOff` is one value, `#8d8d8d`, in both light themes, and Primer's progress track is a border colour. A solid `#8d8d8d` gives 3.32:1 on white but 2.91:1 on `#f0f0f0`; black at 50% holds 3.95:1 and 3.87:1.
- [moderate] **One translucent neutral for subtle fills.** Hover, skeletons and secondary buttons take an alpha fill that keeps its distance from any surface: Atlassian's `color.background.neutral` is `#0515240F` in light and `#CECED912` in dark; Primer's `bgColor-neutral-muted` is `#818b981f`. Black at 10% measures 1.25:1 on both white and `#f0f0f0`. Dark needs a white alpha of its own; over a brand colour or a photo it tints; stacked alphas add up, so keep them on leaf components.

**Build**
- [required] The levels are semantic tokens (`--surface-sunken`, `--surface-page`, `--surface-raised`, `--surface-overlay`, each with `-hover` and `-pressed`, plus `--scrim`), re-pointed per theme as code-standard rule 53 sets out ([tokens](../../code/tokens.md)). A component names the level, never a ramp step.
- [moderate] Shadows pair with levels as tokens: `--shadow-raised` and `--shadow-overlay`, each with its own dark value at dark strength. The border goes in the token, as Primer's `0 0 0 1px` ring does, or as a separate `--border-overlay`; systems split on which ([elevation: the ring inside the shadow token](#elevation-borders-radius-and-shape)). Shadow offsets stay px (code-standard rule 54).
- [weak] `dialog::backdrop { background: var(--scrim); }`, and the dialog box itself is `var(--surface-overlay)`.
- [weak] A popover or menu sets its fill from `--surface-overlay` wherever it is opened. It never inherits the container's.

**Check**
- *Script:* in each theme, every overlay selector (`[popover]`, `dialog`, `[role=menu]`, `[role=listbox]` pop-ups, toasts) resolves to the overlay level. Overlay L > raised L > page L > sunken L in dark. Every overlay has a border as well as a shadow. Every text role measures 4.5:1 (secondary 4.5:1, disabled exempt) on every level and its hover. The dark shadow's alpha is ≥ 0.5.
- *Script:* could hold the surface pairs as data (overlay, what it opens over, theme, contrast level) and check fill difference or border, and selected row against overlay, over that list on every token change: every failure above passes a per-token contrast run.
- *Judgement:* open a menu from a card inside a sidebar in dark mode. Can you see its edge without the shadow? Forced colours once per release, by hand.

**Sources:** [Material 3 color roles](https://m3.material.io/styles/color/roles) (the page is script-rendered; tones are from [material-color-utilities `color_spec_2021.ts`](https://github.com/material-foundation/material-color-utilities/blob/main/typescript/dynamiccolor/color_spec_2021.ts), and component roles from [material-web tokens v0_192](https://github.com/material-components/material-web/tree/main/tokens/versions/v0_192): dialog `surface-container-high`, menu and rich tooltip `surface-container`, elevated card `surface-container-low`, filled card and filled text field `surface-container-highest`, standard drawer `surface`, modal drawer `surface-container-low`, snackbar and plain tooltip `inverse-surface`, scrim at 0.32). [Material 2 dark theme](https://m2.material.io/design/color/dark-theme) (`#121212`, the 0–16% overlay table, 87/60/38% text, 15.8:1). The overlay formula is `(4.5·ln(1+dp)+2)%` in [ElevationOverlayProvider](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/elevation/ElevationOverlayProvider.java), and grey-not-black is in [Android Dark.md](https://github.com/material-components/material-components-android/blob/master/docs/theming/Dark.md). [Apple HIG dark mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode) (base and elevated) and [Apple HIG color](https://developer.apple.com/design/human-interface-guidelines/color) (primary, secondary and tertiary backgrounds, grouped). [Atlassian elevation](https://atlassian.design/foundations/elevation), with values from `@atlaskit/tokens` 20.11.0 ([light](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.11.0/dist/cjs/artifacts/themes/atlassian-light.js), [dark](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.11.0/dist/cjs/artifacts/themes/atlassian-dark.js)). [Primer primitives](https://primer.style/foundations/primitives/color), with values from `@primer/primitives` 11.10.0 [`dark.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/themes/dark.css), `dark-dimmed.css` and `light.css`. [Radix: understanding the scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale). Naming, polarity and nesting from [Polaris tokens](https://cdn.jsdelivr.net/npm/@shopify/polaris-tokens/dist/css/styles.css), [Ant Design theme](https://ant.design/docs/react/customize-theme), [Spectrum `color-aliases.json`](https://cdn.jsdelivr.net/npm/@adobe/spectrum-tokens/src/color-aliases.json), [Radix Themes tokens](https://cdn.jsdelivr.net/npm/@radix-ui/themes/tokens.css), [GOV.UK `_colours-functional.scss`](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/settings/_colours-functional.scss), [Carbon colour usage](https://carbondesignsystem.com/elements/color/usage/), the [Carbon v11 develop migration guide](https://carbondesignsystem.com/migrating/guide/develop) and [`@carbon/themes` 11.85.0](https://cdn.jsdelivr.net/npm/@carbon/themes@11.85.0/lib/index.js). `surface.current` from [`@atlaskit/primitives` 22.7.1 `box.js`](https://cdn.jsdelivr.net/npm/@atlaskit/primitives@22.7.1/dist/cjs/components/box.js). Base and elevated from [UIKit `userInterfaceLevel`](https://developer.apple.com/documentation/uikit/uitraitcollection/userinterfacelevel); scroll-under from the [Compose Material 3 token sources](https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens) (`AppBarTokens`, `MenuTokens`, `DialogTokens`) and [UIKit `scrollEdgeAppearance`](https://developer.apple.com/documentation/uikit/uinavigationbar/scrolledgeappearance). High contrast from [`@primer/primitives` 11.10.0 `dark-high-contrast.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/themes/dark-high-contrast.css). [shadcn/ui theming](https://ui.shadcn.com/docs/theming). [Vercel Geist materials](https://vercel.com/geist/materials) names base, small, medium and large on the page and tooltip, menu, modal and fullscreen floating; its shadow values are under [elevation](#elevation-borders-radius-and-shape). [Linear's redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) generates "background, foreground, panels, dialogs, and modals" elevations from base, accent and contrast in LCH, also without values. The sources disagree in three places. On pure black, Apple uses `#000` as its base and the others never do. On inputs, Material raises them and Primer sinks them. On light-mode containers, Material darkens them as emphasis rises, where Atlassian and shadcn keep raised and overlay white and lift them by shadow. Polarity and the dark overlay's place are contested too (above). Everything here is adoption evidence; no user research on surface polarity, nesting or dark steps was found. Surface and elevation token names across systems are in [token-taxonomy: elevation and shadow names](../../code/token-taxonomy.md#elevation-and-shadow-names).

---

## Text value levels

How many text colours a product uses and how far apart they sit. Surfaces are [*Surfaces and elevation levels*](#surfaces-and-elevation-levels); colour roles are [*Colour roles and semantics*](#colour-roles-and-semantics).

**What good looks like**
- [strong] **Two to four readable text levels, plus disabled.** Primer's `fgColor-default` and `fgColor-muted` (`#1f2328`, `#59636e`, light) ([Primer primitives, light](https://unpkg.com/@primer/primitives@11.10.0/dist/css/functional/themes/light.css)); Carbon's `$text-primary` "Primary text; Body copy; Headers", `$text-secondary` "Secondary text; Input labels" and `$text-helper` "Tertiary text; Help text" ([Carbon color tokens](https://carbondesignsystem.com/elements/color/tokens/)); Atlassian's `color.text`, `color.text.subtle` and `color.text.subtlest` ([Atlassian tokens, light](https://unpkg.com/@atlaskit/tokens@20.11.0/dist/cjs/artifacts/themes/atlassian-light.js)); Apple's four label colours, secondary for "a subheading or additional information" and quaternary "such as watermark text" ([Apple HIG color](https://developer.apple.com/design/human-interface-guidelines/color)).
- [strong] **The lowest readable level still passes 4.5:1 on its surface.** On white, Carbon's helper `#6f6f6f` ([Carbon themes](https://unpkg.com/@carbon/themes@11.85.0/scss/generated/_themes.scss)) is 5.02:1 and Atlassian's subtlest `#6B6E76` 5.10:1; Primer's muted `#59636e` is 6.11:1 (ratios computed from the published values, WCAG 2 formula). Primer: "All contrast values for text and borders are calculated against bgColor-muted" ([Primer color usage](https://primer.style/product/getting-started/foundations/color-usage/)).

**How**
- [weak] **Bolder means more contrast.** Atlassian: "Emphasis can range from subtlest to boldest. Bolder colors have more contrast against the default surface" ([Atlassian color](https://atlassian.design/foundations/color)).
- [weak] **Each level has one job.** Carbon names the job in each token's role (above): body and headings, labels and secondary text, help text; a level picked by eye rather than by job is the drift to look for.
- [required] Placeholder text is held to 1.4.3 like any other text, which "applies to text in the page, including placeholder text"; of its exceptions, the one that touches text levels is text that is "part of an inactive user interface component" ([Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)). Carbon's placeholder, `rgba(22,22,22,.4)` on white ([Carbon themes](https://unpkg.com/@carbon/themes@11.85.0/scss/generated/_themes.scss)), falls below it.

**Cases**
- A page uses five greys for text, two of them a hair apart → map each to one of the product's levels; two levels closer than a reader can tell apart are one.

**Accessibility**
- [required] [1.4.3 Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) applies to every readable level; measuring it on every surface in every theme is [*Surfaces and elevation levels*](#surfaces-and-elevation-levels)' Accessibility.

**Build**
- [required] Text levels are semantic tokens (`text-default`, `text-muted` and so on), one per level, themed per code-standard rule 53 ([tokens: three tiers](../../code/tokens.md#three-tiers)).

**Check**
- *Script:* could collect computed text colours per page, map each to a text token, flag any untokened colour, and measure each against its painted background in each theme.
- *Judgement:* does each level's job read on sight: body, secondary, help?

**Sources:** Primer (primitives and color usage), Carbon (tokens), Atlassian (tokens and color), Apple (HIG color). Apple publishes no values for its label colours.

---

## Emphasis and the attention budget

**What good looks like**
- [strong] One primary action per view: Carbon and GOV.UK keep one per page, Apple one or two prominent buttons per view ([button hierarchy](../components/button.md#button-hierarchy)).
- [weak] A region the person opened (a dialog, a side panel) may have its own; Carbon allows a second only in a "temporary flow" ([Carbon button usage](https://carbondesignsystem.com/components/button/usage/); [button hierarchy](../components/button.md#button-hierarchy)).
- [moderate] The accent colour appears where action is, and rarely elsewhere: Carbon, "Additional colors are used sparingly and purposefully" ([Carbon color](https://carbondesignsystem.com/elements/color/overview/)); Spectrum 2 saves its highlight colour for high-action moments ([Adobe, 2023](https://blog.adobe.com/en/publish/2023/12/12/adobe-unveils-spectrum-2-design-system-reimagining-user-experience-over-100-adobe-applications)).
- [weak] Button roles are visibly ranked, as [button hierarchy](../components/button.md#button-hierarchy) maps them.
- [weak] When the important thing does not stand out, its neighbours are turned down.

**How**
- [weak] How many primaries and which button roles is [button hierarchy](../components/button.md#button-hierarchy); this section is the budget the buttons spend from.
- [weak] Order of levers, cheapest first: position, weight, colour, size. Colour spends the most budget.
- [weak] [Carbon](https://carbondesignsystem.com/elements/color/overview/): grey is dominant, blue is action, "Additional colors are used sparingly and purposefully."
- [weak] Refactoring UI's *De-emphasize to emphasize* (commentary, title only): mute secondary text and actions before enlarging the primary.

**Cases**
- A toolbar with Save, Publish and Export all filled → Publish primary, Save secondary, Export tertiary or in a menu.
- A dashboard with a primary button in each of four panels → one primary for the view; the panels' actions take a quieter role ([button hierarchy](../components/button.md#button-hierarchy)).
- Every table row has a filled "Edit" button → a text button or an icon button with a name; forty filled buttons spend the budget forty times.
- The primary action is lost among bold headings and coloured badges → turn down the badges and heading weight first.
- A destructive "Delete" styled as primary on a settings page → secondary or destructive variant, separated from the safe action.

**Accessibility**
- [required] Hierarchy carried by colour alone fails [1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) for a reader who cannot see the hue; a secondary button needs a visible boundary at 3:1 ([1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)) or a label that makes it a button.

**Build**
- [required] Button rank is a variant attribute (`appearance="primary"`) per code-standard rules 9 and 38 ([figma handoff: variants to attributes](../../code/figma-handoff.md#variants-to-attributes)).
- [weak] Accent colour comes only from the action role tokens ([tokens: three tiers](../../code/tokens.md#three-tiers)).

**Check**
- *Script:* could count primary or accent-filled buttons per page or frame against a project threshold, and flag two prominent buttons side by side.
- *Judgement:* is the one emphasised thing the right one, and can a first-time reader find it in a second?

**Sources:** Carbon, Adobe's Spectrum 2 launch post (no Spectrum documentation page on it was found) and Refactoring UI as above; the one-primary sources and their disagreement are in [button hierarchy](../components/button.md#button-hierarchy).

---

## Density modes

**What good looks like**
- [weak] Comfortable by default; compact as an option for data-heavy views.
- [weak] Density changes spacing; type stays the same.
- [required] Targets stay at or above the minimum in compact (WCAG 2.5.8).

**How**
- [weak] [Cloudscape](https://cloudscape.design/foundation/visual-foundation/content-density/): comfortable is "active by default"; compact is "for data intensive views"; in compact "the reduced spacing scale" reaches all components; users choose.
- [weak] Implement compact as a swap of spacing tokens, one step down the scale; leave the type ramp untouched.
- [weak] Table row heights: [tables: density and row height](../patterns/tables.md#density-and-row-height).
- [weak] Compact never becomes the only mode of a product people read at length.

**Cases**
- A findings table needs more rows on screen → offer compact on that table, with a visible toggle that persists.
- A designer shrinks body text to 12px for compact → keep the type, reduce padding and gaps.
- Compact icon buttons become 20px → keep a 24px hit area (figma-standard rule 26).
- A docs site asks for compact → no; density is for scanning data, and prose suffers.

**Accessibility**
- [required] [2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) (AA); figma-standard rule 26 for components.

**Build**
- [required] Compact is a mode, `[data-density="compact"]`, that re-points spacing tokens only; type tokens are untouched (code-standard rule 53).
- [required] In compact, the target keeps [2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and figma-standard rule 26 by padding or a pseudo-element hit area. Detail: [tokens: density](../../code/tokens.md#density) and [responsive: touch targets](../../code/responsive.md#touch-targets).

**Check**
- *Script:* could verify compact values are on the scale, type tokens identical across modes, and target sizes in both.
- *Judgement:* does this view need compact, or does it need less on it?

**Sources:** Cloudscape is the clearest; Carbon sets 44px for interactive icons on touch ([icons](https://carbondesignsystem.com/elements/icons/usage/)). 24px is the floor (WCAG AA, figma-standard rule 26) and 44px, Carbon's and Apple's, the touch target.

---

## One size scale per screen

**What good looks like**
- [required] A tool's size step follows design-standard rule 16 in every region: inspector, work area, matrix, header bar.
- [required] Under design-standard rule 16, a preview tile is never twice the height of the controls around it while their labels sit at caption size.
- [weak] A larger size is a deliberate emphasis on one thing (the primary action, the object's name), never the result of each region being drawn on its own.

**How**
- [moderate] **Pair control height and text style once.** Carbon pairs them by name: a small button is for "32px small sized input fields", a medium one for "40px medium sized input fields", and "We do not recommend mixing different button sizes in button groups" ([Carbon button](https://carbondesignsystem.com/components/button/usage/)); "Be sure to use a consistent field height when pairing form components on the same page" ([Carbon text input](https://carbondesignsystem.com/components/text-input/usage/)). Apple: "As much as possible, use identical button heights for visual consistency" ([Apple buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)).
- [weak] **Rows and bars follow the same step.** Carbon: a table's "column header row should always match the row size of the table", and pagination height "should always match the row height" ([Carbon data table style](https://carbondesignsystem.com/components/data-table/style/)). An inspect list's row, an editor's row and a matrix cell share one height ([property editors: read-only inspect list](../patterns/property-editors.md#read-only-inspect-list)).
- [weak] **Tiles pair with a text style.** Windows: "For multi-line lists, use Body and Caption from the type ramp, and 32epx icons", and grid items with icons take "Caption text that is center-aligned" ([Windows content basics](https://learn.microsoft.com/en-us/windows/apps/design/basics/content-basics)). Write the pairing down: a tile of N px takes text style X; a tile that grows takes the next style, or holds a smaller preview.
- [weak] **A product type set for tools.** Carbon's productive set is for "product spaces, where users benefit from a more condensed treatment", expressive styles "would be distracting if used in product" ([Carbon typography](https://carbondesignsystem.com/elements/typography/overview/)). How many styles a product and a screen use is [typography](#typography)'s.
- [moderate] **Density is one switch for the whole product.** Cloudscape: modes "are applied to the entire application, and in all regions… Don't apply compact mode to individual pages or standalone components" ([Cloudscape content density](https://cloudscape.design/foundation/visual-foundation/content-density/)); Spectrum's scale is "the overall size of all of the components on the page" ([Adobe, Spectrum workshop](https://developer.adobe.com/express/add-ons/docs/guides/learn/how_to/tutorials/spectrum-workshop/part3)). Material's density is set per component and "Applying density mixin on parent component does not automatically apply density to its children" ([Material density](https://github.com/material-components/material-components-web/blob/master/packages/mdc-density/README.md)), so a wrapper must pass the step down itself. A dense region inside a comfortable tool is [density modes](#density-modes)' compact, applied whole, not a per-region size.

**Cases**
- A variants matrix draws 160px preview tiles labelled in 11px caption, next to an inspector of 32px controls and 14px text → size the tiles from the tool's step (a cell a fixed multiple of the row height) and label them in the body or small style the inspector uses.
- A header bar uses 40px buttons over panels of 32px controls → one step: 32px in a dense tool, the object's name the only larger element.
- One panel was set compact and its neighbour comfortable → one density for the product, switched in one place.

**Accessibility**
- [required] [2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html): the smallest step still meets it. [1.4.4 Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html): a step is a minimum height, never a fixed one.

**Build**
- [required] The step is a mode on the root (`[data-size="sm|md"]`, or the density mode) that sets control height, row height, icon size and the paired text styles as tokens; components read the tokens, never their own size prop per region (code-standard rule 53, code-standard rule 38).
- [required] Tile and cell sizes are calculations from the row token (`calc(var(--row-height) * 4)`), not literals (code-standard rule 22). Detail: [tokens: density](../../code/tokens.md#density).

**Check**
- *Script:* could collect every interactive element's rendered height and every text node's font size on one screen and flag more than two control heights, or a text size off the paired styles; on Figma, the same over a frame's instances.
- *Judgement:* is each larger size an emphasis someone chose, or a region drawn on its own?

**Sources:** Carbon, Apple, Windows, Cloudscape, Spectrum and Material as linked. They agree on matched heights within a group and one density across an application; Material alone sets density per component. No source states the rule across regions or for tiles beside text; design-standard rule 16 extends Carbon's and Apple's same-height rule to the whole screen, with the Windows pairing as the one source for tiles.

---

## Quiet chrome in a dense tool

**What good looks like**
- [strong] The work is the brightest, most contrasted thing on screen; bars, panels and controls are neutral greys a step or two off the background. Figma's UI3 brief: "Center your ideas, not Figma's UI" ([Figma, behind the UI3 redesign](https://www.figma.com/blog/behind-our-redesign-ui3/)).
- [strong] One accent colour, spent on selection, focus and the one primary action; hover is a neutral step, never the accent.
- [moderate] Groups made by space and one quiet fill or hairline, never boxes inside boxes.
- [moderate] Every region draws from the same few values: one control height, two text sizes, one icon size, one control radius ([one size scale per screen](#one-size-scale-per-screen)).
- [weak] Emphasis by weight and text colour before size; a panel's headings are its body size, heavier.

**How**
- [moderate] **Neutral steps with fixed jobs.** Radix Colors gives each step of a 12-step scale one job: "Step 3 is for normal states", "Step 4 is for hover states", "Step 5 is for pressed or selected states"; step 6 for "subtle borders on components which are not interactive", 7 for interactive ones, 8 for "stronger borders… and focus rings"; 11 "for low-contrast text", 12 "for high-contrast text" ([Radix, understanding the scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale)). Framer's editor exposes three text levels (`text`, `text-secondary`, `text-tertiary`), three backgrounds and one tint ([Framer plugin interface](https://www.framer.com/developers/interface)). Take the project's roles; keep three text levels and one accent.
- [strong] **The accent marks where the person is.** Apple's accent colour colours "buttons, selection highlighting, and sidebar icons" ([Apple colour](https://developer.apple.com/design/human-interface-guidelines/color)); Figma's plugin tokens keep blue for `border-selected` ("focused / selected inputs") and `bg-brand` ("blue primary button") beside separate neutral `bg-hover` and `bg-selected` families ([Figma plugin CSS variables](https://developers.figma.com/docs/plugins/css-variables)); Sketch's Big Sur redesign used one accent, "now orange, to match our brand colors" ([Sketch, Yes Sur](https://www.sketch.com/blog/yes-sur-behind-the-scenes-of-sketchs-macos-makeover/)). A selected row is an accent-tinted fill (Radix accent step 3 to 5) or a neutral fill with an accent mark, never both a fill, a border and bold text.
- [weak] **Controls show they are controls, quietly.** Figma moved away from "sharp edges, abstract icons, subtle affordances" because complex controls became "harder to parse", and gave UI3 "backgrounds on inputs, borders around dropdowns, rounded corners" (Figma, behind the UI3 redesign). A field is a filled neutral surface; its border strengthens on hover and turns accent on focus. A widely used community clone of Figma's UI draws a 24px text box with no visible border at rest, a border on hover and the selected colour on focus ([create-figma-plugin, commentary](https://github.com/yuanqing/create-figma-plugin)).
- [moderate] **Group by space, then fill, then line.** Apple: group related items with "negative space, container shapes, or separator lines", and "adding nested boxes… can make your interface feel busy" ([Apple layout](https://developer.apple.com/design/human-interface-guidelines/layout); [Apple boxes](https://developer.apple.com/design/human-interface-guidelines/boxes)). Figma's `bg-secondary` is "A light grey fill used to create sections on top of a background" (Figma plugin CSS variables). Inside a panel: one hairline (or 8px more space) between sections, no card around a section, no border around a row. A border identifies a control's edge or separates two regions; it does not decorate ([elevation, borders, radius and shape](#elevation-borders-radius-and-shape)).
- [weak] **Fewer chrome surfaces.** Apple: "Reduce the use of toolbar backgrounds and tinted controls", and "Minimize the number of groups… aim for a maximum of three" in a toolbar ([Apple toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)). Bars and panels share one background, separated from the work by a hairline; the work area may sit one step lighter or darker.
- [strong] **A dense tool's sizes.** Sources give one ladder of small sizes. Controls: Radix's sizes 1, 2 and 3 are 24, 32 and 40px tall in every control (button, text field, segmented control; [Radix Themes source](https://github.com/radix-ui/themes/tree/main/packages/radix-ui-themes/src/components)); shadcn's small button and sidebar row are 32px (`h-8`) and its default 36px ([shadcn button source](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/button.tsx)). Text: macOS sets body at 13pt with Callout 12 and Subheadline 11, and Headline is 13pt bold, the body's size at a heavier weight ([Apple typography](https://developer.apple.com/design/human-interface-guidelines/typography)); Material's Label small is 11/16, Label medium and Body small 12/16, Body medium 14/20 ([material-web type tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-typescale.scss)); Radix's size 1 is 12/16 and size 2 14/20 ([Radix typography](https://www.radix-ui.com/themes/docs/theme/typography)); the Figma clone uses Inter at 11 and 12px, 400 and 600, line height 16px (create-figma-plugin, commentary). Where they agree, a dense web tool takes: controls and rows 32px (24px in compact), labels and secondary text 12/16, values and body 13/20 or 14/20, panel and section headings the body size at 600; icons 16px in a 24 or 32px control ([iconography](#iconography)).
- [weak] **Spacing on a 4px base, few values.** Radix's space scale is 4, 8, 12, 16, 24, 32, 40, 48, 64 ([Radix spacing](https://www.radix-ui.com/themes/docs/theme/spacing)); its card pads 12 or 16px at sizes 1 and 2 (source). A panel uses 12 or 16px side padding (one value for every panel), 4 or 8px between rows, 16 or 24px between sections.
- [moderate] **Radius from one small scale.** Radix's radius steps are 3, 4, 6, 8, 12, 16px, multiplied by one product-wide factor (Radix Themes radius source); Material's run 4, 8, 12, 16, 28 ([material-web shape tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-shape.scss)). In a dense tool: 4 to 6px on controls, 8px on popovers and panels that float, 12px on dialogs; fixed panels are square.
- [moderate] **Panels fixed, resizable, never floating over the work.** Figma reverted floating panels because they "hindered people who spend many hours a day in Figma" and "cramped the canvas"; "panels are fixed, but still resizable" ([Figma, our approach to UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/)); Sketch kept "fixed sidebars that felt less distracting in the context of a canvas-based design tool" ([Sketch, a tour of Copenhagen](https://www.sketch.com/blog/a-tour-of-copenhagen/)). Widths: [sidebars: showing and hiding panels in a tool layout](../patterns/sidebars.md#showing-and-hiding-panels-in-a-tool-layout).
- [weak] **Refine by removing.** Figma "started with extreme changes, stripping away features until they were missed… then dial back as needed", and rejected a hover-only "super-minimal UI" (Figma, behind the UI3 redesign). Before adding a border, a colour or a size, take one away and see whether anything was lost.

**Cases**
- A sidebar's selected item has an accent fill, an accent border and bold text, and hovered items turn accent too → selected: one accent-tinted fill; hover: a neutral step.
- An inspector wraps each section in a bordered, shadowed card inside a bordered panel → drop the cards; one hairline or 8px more space between sections.
- A tool uses 11, 12, 13, 14 and 16px across its panels → two sizes, 12 and 13 (or 12 and 14); headings by weight.
- Panel headings in 11px uppercase with wide tracking above 14px values → sentence case at the body size, weight 600, secondary colour if the panel has many.
- Every field has a 1px mid-grey border at rest, so the inspector reads as a grid of boxes → filled fields with no resting border, or the faintest border step; the border strengthens on hover and focus, keeping 3:1 for the control's identifying boundary where the fill does not give it.
- The top bar is a different grey from the sidebar, which differs from the inspector → one chrome background; the work area alone differs.

**Accessibility**
- [required] [1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (AA): quiet does not mean invisible; it applies to whatever identifies a field (its fill against the panel, or its border) and the focus indicator. A borderless field whose fill is 1.1:1 against the panel fails.
- [required] [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) applies to secondary and tertiary text at 12px; Radix guarantees its step 11 only to APCA Lc 60 on step 2, so measure it in WCAG terms.
- [required] [1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html): a selected row that differs only by a faint tint needs a second cue (weight, a check, an accent bar).

**Build**
- [required] The neutral steps and the accent are role tokens (`--color-bg-hover`, `--color-bg-selected`, `--color-border-control`, three text roles), never palette steps in components (code-standard rule 22; [tokens: three tiers](../../code/tokens.md#three-tiers)).
- [required] Hover and selected are styled per code-standard rule 9, one rule per role.
- [weak] Panel padding, row gap and section gap are three tokens shared by every panel; a fixed panel has no radius token of its own.

**Check**
- *Script:* could count distinct font sizes, control heights, radii, border colours and background colours on one screen, flag the accent colour on any hover style, a border inside a bordered container inside a panel, and measure field-to-panel and focus-ring contrast against 3:1.
- *Judgement:* squint at the screen: is the work the loudest thing, and is there exactly one place the accent marks where you are?

**Sources:** Figma, Sketch, Framer, Radix, shadcn/ui, Material, Apple and WCAG as linked. They agree on neutral chrome, one accent and fixed panels. No primary source publishes Figma UI3's own sizes, panel padding or heading style; the clone's values are commentary and the dense sizes come from Radix, Material and Apple, which agree on 12px secondary text and 24/32px controls. Figma's UI3 added visible affordances back after a minimal phase, so "quiet" means low contrast at rest, not hidden (1.4.11 still holds).

---

## Elevation, borders, radius and shape

**What good looks like**
- [strong] Two shadow roles that components use, resting and floating, each component mapped to one; their pairing with levels is [surfaces and elevation levels: build](#surfaces-and-elevation-levels). Further steps only for a state (hover, drag) or a surface over another floating one.
- [strong] Shadows only on things that float or move; rows in tables and lists are separated by 1px dividers inside a bordered container, grouping by space or a border.
- [strong] A few radius roles over one short scale (detail, control, container, overlay, full), so every control shares one radius ([Atlassian radius](https://atlassian.design/foundations/radius)); the token side is [tokens: radius tokens](../../code/tokens.md#radius-tokens).
- [strong] Nested shapes are concentric: inner radius = outer radius − padding, and a focus ring outside a component takes its radius plus the offset ([WWDC25 session 356](https://developer.apple.com/videos/play/wwdc2025/356/), [Spectrum rounding](https://spectrum.adobe.com/foundations/styles/object-styles/rounding)).

**How**
- [weak] Elevation: [Atlassian](https://atlassian.design/foundations/elevation) names sunken, default, raised and overlay, pairs raised and overlay with their shadows, and says "don't use to group content when a border or white space would suffice."
- [strong] **Systems ship one to seven steps; components use two.** Atlassian ships `elevation.shadow.raised` (mostly for cards that move) and `.overlay`; Primer `shadow-resting-*` and `shadow-floating-*`; Carbon one `box-shadow` mixin for menus and popovers, with flat tiles; Ant Design's `boxShadow` and `boxShadowSecondary` are the same three layers. Material's six levels are used sparsely: elevated card `level1`, menu `level2`, dialog `level3`, `level4` mostly as a state (a dragged card).
- [strong] **A shadow token is a key layer and an ambient layer, or a ring and a drop.** The key layer is tight and darker and draws the edge; the ambient layer is wide and paler and says how far. Material's `level3` is `0 1px 3px 0` at 30% plus `0 4px 8px 3px` at 15%, and its levels grow in offset, blur and spread while both opacities stay fixed. Primer's floating shadows open with a `0 0 0 1px` ring; Atlassian's pair a drop with a `0 0 1px` edge at 31%. A single layer has to choose: at `0 4px 12px` a white card's top edge vanishes on white, and darkening it muddies the bottom. Polaris's single layers with negative spread are the counter-example, beside a bevel on its cards.
- [strong] **What twenty-one systems ship per role, light and dark.** The widest drop layer of each system's card, menu or popover, and dialog token, read from their packages in December 2026 (sources at the end of this section); range, with the median in brackets, alpha as black on white:

  | Role | y offset | Blur | Alpha, light | Alpha, dark | Key or edge layer, light | Systems |
  |---|---|---|---|---|---|---|
  | Resting (card) | 1–5px (2) | 0–12px (4) | 4–25% (10%) | 15–80% (30%) | blur 0–2px, 4–31% | 15 |
  | Floating (menu, popover) | 2–16px (4) | 6–60px (16) | 5–30% (12%) | 15–100% (33%) | blur 0–4px, 2–31% (12%) | 19 |
  | Modal (dialog) | 4–40px (13) | 8–80px (22) | 5–28% (14%) | 12–100% (about 40%) | as floating, where kept | 14 |

  Shoelace and Web Awesome are one lineage, and Untitled UI's `sm` equals Tailwind's; Radix's tinted `gray-a` layers are left out of the alphas. Which token each role takes is each system's components' own: shadcn's popover `shadow-md`, card `shadow-sm` and dialog `shadow-lg`; Polaris's popover `shadow-300` and modal `shadow-600`; Material's card `level1`, menu `level2` and dialog `level3`; Base Web's popover and menu `600` and dialog `shallowBelow`.
- [strong] **The parts scale together.** Ratios between the parts of one shadow, and between one role and the next, over the same systems (light, floating level unless said):

  | Ratio | Median | Range | Systems |
  |---|---|---|---|
  | wide layer's blur ÷ its y offset | 3 | 1.5 (Atlassian `0 8px 12px`, Tailwind, SLDS, Polaris, Geist) – 5 (Radix `0 12px 60px`, Cloudscape `0 4px 20px`) | 17 |
  | narrowest layer's alpha ÷ widest layer's alpha | 1 | 0.33 (Primer, Geist) – 3 (Chakra) | 11 |
  | widest layer's blur ÷ narrowest layer's blur | 4 | 1.5 (Primer, Tailwind, SLDS) – 24 (Geist, whose key is `0 1px 1px`) | 12 |
  | resting → floating, wide blur | 2.5 | 1.5 (Spectrum) – 20 (Radix) | 14 |
  | floating → modal, wide blur | 1.33 | 1 (same token) – 4.4 (Primer) | 14 |
  | modal ÷ floating, wide alpha | 1 | 0.75 (Base Web) – 2 (Primer) | 13 |
  | dark ÷ light alpha | 2.5 | 1 (Material, Base Web) – 6.4 (Chakra) | 15 |

  So a role is bigger, not darker, than the one below it in most systems, and the tight layer is about as dark as the wide one or darker.
- [contested] **One layer, two, or three and more: all three ship at scale.** One: Carbon, Polaris, Paste (most tokens), Cloudscape's dropdown, Base Web, Shoelace and Web Awesome. Two: Material, Fluent, Atlassian, Tailwind, Gestalt, Chakra, SLDS 2, Mantine. Three or more: Spectrum (ambient, transition and key), Ant Design, Radix, Primer's floating tokens (a ring and up to four drops), Geist (a ring and up to three), Untitled UI's `lg` and `xl`. A ring counts as a layer.
- [contested] **A soft profile and a firm one.** The floating level's wide layer runs from 5% to 30% black, median about 12%, middle half 8–16%, over nineteen systems: Ant Design 8% with a 5% outer layer, Mantine 5% (`md`, beside 4%), Geist 6%, Spectrum and Untitled UI (`lg`) 8%, Tailwind, Gestalt, Cloudscape and Chakra 10%, Primer 12%, Fluent 14%, Material, Atlassian and Radix (`black-a3`) 15%, SLDS 15.7%, Base Web 16%, Polaris and Paste 20%, Carbon 30%. The soft end stacks faint layers at 2–10%, often with negative spread: Geist's menu is `0 1px 1px` 2%, `0 4px 8px -4px` 4% and `0 16px 24px -8px` 6%; Untitled UI's `lg` 8%, 3% and 4%; Mantine, Tailwind, Ant Design and Spectrum likewise. The firm end ships one or two layers at 15–30%: Paste, Polaris, Base Web, Material, Atlassian, Carbon. Geist's soft drops come with a ring (below); Mantine's and Untitled UI's come without one.
- [strong] **A key layer, where a system has one, is tight.** Blur 0–4px and y 0–2px, alpha 2–31%, median about 12%: Material `0 1px 2px` 30%, Atlassian `0 0 1px` 31%, Chakra `0 0 1px` 30%, Ant Design `0 3px 6px -4px` 12%, Spectrum `0 0 2px` 12% (8% to 16% by level), Fluent `0 0 2px` 12% (named its ambient), Tailwind 10%, Gestalt `0 1px 4px` 8%, SLDS 2 `0 0 2px` 7.8%, Geist `0 1px 1px` 2%.
- [strong] **Blur is about three times the y offset, and x is zero.** At the floating level y runs 2–16px (median 4) and blur 6–60px (median 16); the ratio is in the table above. Only side panels move x (below).
- [strong] **Spread tucks a drop under the edge, or widens a faint ambient.** Negative spread on drops, so a long offset does not show at the sides, in ten systems: Polaris (−1 to −8px), Tailwind, Untitled UI, Mantine, Geist, Web Awesome, Ant Design, Primer (−3 to −24px), Radix (to −20px), SLDS 2 (−2 to −4px). Positive on the wide ambient in Material (1–6px, growing with level), Cloudscape (1–2px) and Ant Design (`0 9px 28px 8px` at 5%). A ring is spread 1px (Gestalt 0.5px) with blur 0.
- [contested] **The light edge: a spread ring, a 1px-blur edge layer, or neither.** A `0 0 0 1px` ring: Primer (`#d1d9e0` at 25%, about 4.5% black on white, on `floating-small` only), Paste (`#edeef2`, about 7%), Geist (black 7.8%), Cloudscape (`#e9ebed`, about 8.6%, on containers), Gestalt (0.5px, 6%), Radix (`--gray-a3`). A `0 0 1px` edge layer: Atlassian 31%, Chakra 20–30%, Spectrum 8–16%, SLDS 2 (`0 0 2px`, 7.8%). Neither: Material, Fluent, Ant Design, Carbon, Polaris (an inset bevel on cards instead), Tailwind, Mantine, Base Web, Shoelace, Untitled UI. A ring draws at 4.5–8.6% black; an edge layer ships at 8–31%, since most of its blur hides behind the surface.
- [contested] **Alpha fixed across levels, or stepping up.** Fixed, with offset and blur growing: Material (30% and 15% at every level), Fluent (14% and 12%), Tailwind `sm` to `xl` (10%), Paste per kind, Gestalt, Atlassian, Base Web (16% from `400` to `700`), Shoelace (12% from `small` to `x-large`), Web Awesome (12%), Mantine (5% and 4%), Untitled UI `lg` and `xl` (8%), Geist (menu and modal 6%). Stepping: Spectrum's key 8% → 12% → 16%, Primer floating 12% → 24% → 32%, SLDS 2 15.7% → 20%, Polaris 7% → 28%, Chakra 10% → 16% at `2xl`, and Tailwind's and Untitled UI's `2xl` (25%, 18%).
- [contested] **The dialog: the menu's token, or one step up.** The same token: Atlassian's `overlay` ("Use for the box shadow of elements that sit on top of the UI, such as modals, dropdown menus, flags, and inline dialogs" ([`@atlaskit/tokens` 20.15.2](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.15.2/dist/cjs/artifacts/tokens-raw/atlassian-light.js))), Cloudscape (dropdown, modal and popover alike), Chakra (`lg`), Ant Design (`boxShadow`). One step up: Material (`level2` → `level3`), shadcn (`shadow-md` → `shadow-lg`), Primer (`floating-small` → `floating-large`, 12% → 24%), Paste (`shadow` → `shadow-high`), Radix (`--shadow-5` → `--shadow-6`), Polaris (`shadow-300` → `shadow-600`), Geist (`material-menu` → `material-modal`). Base Web's dialog (`shallowBelow`, 12%) sits below its popover (`600`, 16%).
- [moderate] **A side panel's shadow falls sideways.** Paste's `elevation-left-20`, for elements that "open from the right side of the screen" ([Paste `tokens.raw.json`](https://cdn.jsdelivr.net/npm/@twilio-paste/design-tokens@10.15.0/dist/themes/dark/tokens.raw.json)), is a ring, `-4px 0 8px` at 10% and `-16px 0 32px` at 5%, and its `shadow-right` is `-4px 0 8px -4px`; Ant Design ships a drawer shadow per side (`boxShadowDrawerRight`, `Left`, `Up`, `Down`) with the offsets turned.
- [moderate] **Use the lowest level that still reads.** Geist: "Favor the lowest elevation that still reads as elevated against its background; over-elevating is a common source of visual noise." ([Geist materials](https://vercel.com/geist/materials)). Atlassian says the same of grouping, in the first item of this list.
- [strong] **The shadow's colour is its own token, near-black, with a value per theme.** Material uses its neutral at tone 0, Carbon `$shadow` (`rgba(0, 0, 0, 0.3)` in White, `0.8` in Gray 100), Polaris `rgb(26, 26, 26)`, Primer `#25292e` and `#1f2328`. A composite references it, so a theme changes it without rewriting every shadow; Radix instead writes a composite per theme over a fixed scale (next item).
- [contested] **Where the shadow colour's value comes from: a raw alpha per theme, an alias to an alpha scale, or a solid colour the shadow fades.** Of eighteen systems read, eight write a raw alpha colour: Primer's `shadow/resting/medium` colours are `#25292e` at 10% and 12% in light, `#010409` at 40% and 80% in dark ([Primer Figma export](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/figma/themes/dark.json)); Spectrum's `drop-shadow-color-100…300` are `rgba(0, 0, 0, 0.12…0.2)` in light, `0.36…0.6` in dark, not its `transparent-black-*` primitives ([spectrum-tokens 13.0.0 `color-aliases.json`](https://cdn.jsdelivr.net/npm/@adobe/spectrum-tokens@13.0.0/src/color-aliases.json)); Fluent's `colorNeutralShadowAmbient` and `Key` are black at 12% and 14% in light, 24% and 28% in dark, beside `blackAlpha` primitives it does not use ([Fluent `darkColor.js`](https://cdn.jsdelivr.net/npm/@fluentui/tokens@1.0.0-alpha.25/lib/alias/darkColor.js)); Atlassian, Carbon, Gestalt and Canvas's Sana theme likewise, Polaris and Tailwind with one set of values only. Five alias: Radix Themes' shadows reference `--black-a1…a12`, a scale the same in both themes (5% to 95%), light shadows at low steps and dark at high ones ([Radix Colors `black-alpha.css`](https://cdn.jsdelivr.net/npm/@radix-ui/colors@3.0.0/black-alpha.css), [Radix Themes `tokens.css`](https://cdn.jsdelivr.net/npm/@radix-ui/themes/tokens.css)); GitLab's `shadow-color-default` is `{color-alpha-dark-16}` in light and `{color-alpha-dark-40}` in dark ([GitLab `tokens.dark.css`](https://cdn.jsdelivr.net/npm/@gitlab/ui@145.0.0/src/tokens/build/css/tokens.dark.css)); Paste, Salesforce's SLDS 1 and Canvas's system set the same way. Five keep a solid colour and fade it in the shadow: Material's `md.sys.color.shadow` is neutral tone 0, and its elevation sets the key layer's opacity to 0.3 and the ambient's to 0.15 ([Material `_elevation.scss`](https://cdn.jsdelivr.net/npm/@material/web@2.5.0/elevation/internal/_elevation.scss)); Ant Design multiplies `colorShadow` (`#000`, `rgba(255, 255, 255, 0.2)` in dark) per shadow ([antd `alias.js`](https://cdn.jsdelivr.net/npm/antd@6.7.3/es/theme/util/alias.js)); Open Props, Orbit and Elastic's EUI likewise. The alias needs a primitive that holds its alpha, as a Figma effect colour takes the variable's ([below](#elevation-borders-radius-and-shape)): GitLab's Figma export does, `color-alpha-dark-40` carrying `alpha: 0.4` ([GitLab `constants.json`](https://cdn.jsdelivr.net/npm/@gitlab/ui@145.0.0/src/tokens/build/figma/constants.json)). Only Ant Design gives a reason, for a theme-level shadow colour at all: its shadows still used the light theme's shadow colour, so a hovered card's shadow did not show in dark ([ant-design PR 57511](https://github.com/ant-design/ant-design/pull/57511)). Choose by where the alpha lives: one per theme in the semantic token (raw), one shared ramp (alias), or one per layer (solid).
- [strong] **A dark theme's shadow is several times darker than the light one.** On a dark page a light theme's alpha does not show. At the floating level dark ÷ light has a median of about 2.5 over fifteen systems: Material and Base Web 1 (unchanged), Fluent, Radix and Shoelace 2, Atlassian 2.4, Paste and Gestalt 2.5, Carbon 2.7 (0.3 → 0.8), Spectrum 3 exactly (12/16/20% → 36/48/60%), Primer 3.3, Geist 4–8, Cloudscape 5, Web Awesome 6 (12% → 72%), Chakra 6.4. Small resting layers go further: Primer's `resting-small` 4% → 60%, Cloudscape's dropdown 10% → opaque. Ant Design instead turns its shadow colour white at 20% in dark. Geist: "Test materials in both themes: shadow contrast on dark backgrounds is weaker than on light, so confirm separation still reads." ([Geist materials](https://vercel.com/geist/materials))
- [strong] **In dark, the edge is a light ring, not a black one, at about 9–20% white.** A black outline vanishes on a dark page: Atlassian's dark overlay opens with `0 0 0 1px #BDBDBD1F` (12% of a light grey, about 9% white), Geist's ring is white at 14.5%, Primer's dark floating shadows open with a solid `#3d444d` ring on a `#0d1117` page (about 20%), Chakra adds an inset `0 0 1px` of `gray.300` at 20–30%, Paste's rings are solid `#1f304c` and `#18253c`, and Radix's rings use `--gray-a6`, light in its dark theme (sources above). Cloudscape's container drops its ring in dark. A neutral alpha ramp that turns light in dark gives this in one token.
- [weak] Tint the shadow colour towards the page's hue only on a visibly coloured page: black over cream reads as a grey smudge, a dark brown as shade. Atlassian moved from its navy `#091E42` to a near-neutral `#1E1F21` at the same offsets and alphas; on white the change barely shows.
- [moderate] **A resting shadow is tuned for one ground.** On a grey page the card's fill step and the shadow add up; on white, a 1px resting shadow leaves the top edge undrawn. A resting card directly on white takes a border, a darker key layer, or an edge layer: Atlassian's raised shadow carries `0 0 1px` at 31%, and Primer's and Radix's rings are `0 0 0 1px`. A 1px blur with no spread mostly hides behind the surface; a ring (spread 1, blur 0) draws the outline. Check each shadow on every page colour it will sit on.
- [moderate] **Over a 60% dark scrim, Material's 30%/15% floating shadow read clearly, and a third of that barely showed.** A modal's key and ambient layers at 10% and 5% barely showed, at 20% and 10% read, and at 30% and 15% were clear (tested in Figma, December 2026).
- [moderate] **Hover nudges, drag lifts, press goes down.** Hover is one step up (Material's elevated card `level1` to `level2`, filled button `level0` to `level1`); drag is the floating role (Material `level4`; Atlassian lifts a dragged raised card to overlay and returns it on drop); press returns to rest or an inset (Polaris's `shadow-button-inset`). Atlassian changes a hovered surface's fill or its elevation, never both. Nothing on the page hovers as high as what floats over it.
- [moderate] **Name shadow tokens by role at the tier components use, any numbered scale one tier below.** Atlassian's `elevation.shadow.raised` sits beside `elevation.surface.raised`, so the pairing is in the name; Material's components name a role (`md-comp-dialog-container-elevation`) that points at a step. Fluent's `shadow16` is the key layer's blur, a value name that breaks or lies when retuned.
- [moderate] **An inset ring takes no room; a border survives.** `box-shadow: inset 0 0 0 1px` keeps the box at its set size, as Figma's inside stroke does when excluded from layout, so a stroke that changes with state leaves the label still (Polaris draws its button strokes this way, Radix its recessed `--shadow-1`). A border is the choice for a container with full-bleed children, for any outline that must survive forced colours, and for hairlines. Which channel matches which Figma stroke is [figma handoff: strokes](../../code/figma-handoff.md#strokes-borders-outlines-and-shadows).
- [required] Borders separate where space cannot, and identify a control's edge: that boundary is held to [WCAG 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), a decorative divider is not.
- [strong] Radius by role, as the systems assign it: [Atlassian](https://atlassian.design/foundations/radius) gives 2px to badges and checkboxes, 4px to tags, 6px to buttons and inputs, 8px to cards and menus, 12px to modals, full to avatars; [Primer](https://raw.githubusercontent.com/primer/primitives/main/src/tokens/functional/size/radius.json5) one `borderRadius.default` for standard components; [Material](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/latest/sass/_md-sys-shape.scss) a scale step per component's `container-shape`. Take the project's values; keep the role mapping.
- [strong] Nested radius: inner = outer − padding, never below zero, with a small minimum where padding exceeds the radius. Apple's concentric shapes "calculate their radius by subtracting padding from the parent's" ([WWDC25 session 356](https://developer.apple.com/videos/play/wwdc2025/356/)); [Spectrum's rounding](https://spectrum.adobe.com/foundations/styles/object-styles/rounding) states outer − gap = inner; CSS does the same for a border's inner edge ([CSS Backgrounds 3](https://www.w3.org/TR/css-backgrounds-3/#corner-shaping)). Primer's segmented control uses outer − inset/2 ([source](https://github.com/primer/react/blob/main/packages/react/src/SegmentedControl/SegmentedControl.module.css)), so the formula is the default, not law.
- [strong] Focus ring radius: Atlassian's ring is the component's radius plus 2px for its 2px offset; Primer draws its ring inside the edge (`outline-offset: -2px`) so it reuses the radius ([mixin](https://github.com/primer/css/blob/main/src/support/mixins/misc.scss)). CSS `outline` follows `border-radius` ([Firefox 88](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/88), [Safari 16.4](https://webkit.org/blog/13966/webkit-features-in-safari-16-4/)).
- [strong] Only outward corners are round: an attached group rounds its first and last outer corners, and a sheet or drawer squares the side that meets the screen edge. Primer's dialog drops its radius full screen and keeps only the top corners as a bottom sheet ([Dialog CSS](https://github.com/primer/react/blob/main/packages/react/src/Dialog/Dialog.module.css)); Fluent says not to round where an element touches the screen edge ([Fluent shapes](https://fluent2.microsoft.design/shapes)). No system read changes radius by breakpoint; position does.
- [strong] A circle is a person, a rounded square anything else (a team, project, bot or app): [Atlassian](https://atlassian.design/components/avatar/examples), [Primer](https://primer.style/product/components/avatar/), [Fluent](https://fluent2.microsoft.design/components/web/react/core/avatar/usage) and [GitLab](https://design.gitlab.com/components/avatar) document the same split. A checkbox is never fully round, so it never reads as a radio ([Radix radius](https://www.radix-ui.com/themes/docs/theme/radius)).
- [weak] Pick one shape language: pills and squares mixed in one toolbar look collected.
- [moderate] No published study shows one radius is more usable than another: curvature preference ([Bar and Neta 2006](https://pubmed.ncbi.nlm.nih.gov/16913943/)) is about liking abstract shapes. GOV.UK proposed rounded buttons in 2025 and left them out of v6 after feedback ([discussion 4941](https://github.com/alphagov/govuk-design-system/discussions/4941)). Choose radius for consistency and meaning.
- [required] In code, radii and strokes follow code-standard rule 54; a Figma stroke follows code-standard rule 63.

**Cases**
- Cards with a border, a shadow and a tinted background → one separator is enough; drop the shadow unless the card lifts on interaction.
- A dropdown menu has no shadow and the same surface as the page → overlay level: surface plus shadow, and a border for forced colours.
- Buttons at 6px, inputs at 4px, selects at 8px → one control radius for all three.
- A 16px-radius container holds 16px-radius cards with 12px padding → reduce the inner radius to 4px.
- A focus ring with square corners around a rounded button → radius plus offset.
- A bottom sheet keeps rounded bottom corners against the screen edge → square the edge side; keep the top at its role.
- A Day, Week, Month switch made of three rounded buttons → round only the group's outer corners, written with logical corners.
- A team shown in a circle beside people → a rounded square for the team.
- A card hovers at the dialog's shadow step → the menu it opens no longer looks above it; hover one step, drag to the floating role.
- An issue list rebuilt as shadowed cards with 10px gaps → six rows where eight fitted, and a blur on every row; 1px dividers in one bordered container.
- A card with a full-bleed image and an inset-ring outline → the image paints over the ring along the top; a border.
- A text input drawn as a white field with a soft shadow and no border on white → no boundary of record; a border at 3:1.

**Accessibility**
- [required] [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) applies to the boundary that identifies a control. Shadows vanish in forced colours; a surface needs a border or contrast step as well.
- [required] **A shadow is never the boundary of record.** 1.4.11's Understanding page treats a drop shadow as part of the adjacent colour closest in brightness, not as a boundary to measure; and Atlassian's raised shadow at its darkest, `#1E1F21` at 31% over white, is 1.95:1 before the blur thins it. A control whose edge identifies it (a text input, a select, a checkbox) takes a border at 3:1: Primer's `#d1d9e0` is 1.43:1 on white, `#8c959f` 3.04:1.
- [required] `box-shadow`, inset rings included, computes to `none` in forced colours ([CSS Color Adjustment](https://drafts.csswg.org/css-color-adjust-1/#forced-colors-properties)); a border keeps a system colour. A control outlined only by a ring has no outline there.
- [strong] A hover shadow is supplemental under 1.4.11 and need not meet 3:1, so it is never the only sign that something is interactive: touch users never see it.

**Build**
- [required] Shadows and radii are tokens, their units per code-standard rule 54; a Figma stroke follows code-standard rule 63.
- [strong] A floating surface keeps a border as well as its shadow, since forced colours drop shadows ([figma handoff: states the design lacks](../../code/figma-handoff.md#states-the-design-lacks)); strokes: [figma handoff: strokes: borders, outlines and shadows](../../code/figma-handoff.md#strokes-borders-outlines-and-shadows).
- [required] A shadow token is a DTCG `shadow`: `color`, `offsetX`, `offsetY`, `blur`, `spread` and an optional `inset`, its value one object or an array of them, so a two-layer shadow is one token ([DTCG 2025.10](https://www.designtokens.org/TR/2025.10/format/#shadow), a Community Group report). Each layer's colour is a reference to a theme-aware colour token, one per alpha.
- [moderate] In Figma, an effect style holds the layers, and each drop shadow's colour, offsets, blur and spread can be bound to variables; bound to a colour variable with modes, one style follows the theme (colour and spread bound together, tested in Figma, December 2026; [`setBoundVariableForEffect`](https://developers.figma.com/docs/plugins/api/figma-variables/#setboundvariableforeffect), [bindable fields](https://developers.figma.com/docs/plugins/api/VariableBindableEffectField/)).
- [moderate] **Re-binding an effect's colour zeroes its stored spread, while a bound spread still renders.** Binding a new colour variable to an effect whose spread is already bound reset the effect's own `spread` value to 0; the spread variable stayed bound and the ring still drew (tested in Figma, December 2026). Read a bound spread from its variable, not from the effect's value.
- [moderate] **The last layer in Figma's `effects` array paints on top, so a ring goes last there.** That is the Plugin API's order; the Effects panel's order was not tested. A red ring and a blue offset shadow in one style: with the ring first in the array, the shadow covered it along the bottom edge; with the ring last, it sat on top, even all round (tested in Figma, December 2026, as in October). CSS paints its first `box-shadow` on top ([CSS Backgrounds 3 §6.1.3](https://www.w3.org/TR/css-backgrounds-3/#shadow-layers), [MDN `box-shadow`](https://developer.mozilla.org/en-US/docs/Web/CSS/box-shadow)), so the array's last layer is the first CSS layer; Primer and Paste write the ring first in CSS, Geist writes it last, under its drops. **The order shows only where ring and shadow differ in lightness.** Measured at 4× in a product library (December 2026): in light, a ring of `rgb(22, 22, 22)` at 7.3% over a black key at 10% drew the same either way, within one level; in dark, a white ring at 12.3% over a black key at 50% drew the bottom edge `rgb(14, 17, 21)` ring-first and `rgb(32, 35, 39)` ring-last, the sides 26 against 31.
- [required] **A spread draws only on a rectangle or an ellipse, or on a frame, component or instance that clips its content and has a visible fill.** Figma's help puts the fill at "at least 1% opacity" and the condition on "Clip content" as well ([Figma help: apply effects to layers](https://help.figma.com/hc/en-us/articles/360041488473-Apply-effects-to-layers)); the Plugin API accepts `spread` "only … on rectangles and ellipses, or on frames, components, and instances with visible fill paints and `clipsContent` enabled" ([Effect](https://developers.figma.com/docs/plugins/api/Effect/)). Anywhere else the value is kept and nothing draws, so a ring style (spread 1) on a fill-less wrapper frame around a glass layer shows no ring (seen in a project, December 2026). Give the frame a fill of 1% or more and clip content, or put the style on the filled layer itself. Why a ring with a gap is a stroked layer instead is [figma handoff: focus rings](../../code/figma-handoff.md#focus-rings-reading-their-geometry).
- [strong] **Leave "Show behind transparent areas" off on a shadow over a translucent fill.** Off is the default: "By default, Figma doesn't display drop shadows through transparent areas of the layer" (Figma help, above); the API's `showShadowBehindNode` is "Whether the drop shadow should show behind translucent or transparent pixels within the node's geometry", default `false` (Effect, above). On, the drop and the ring draw under the translucent fill and tint it (seen on a glass surface in a project, December 2026). The option is offered only where a fill is under 100%, a stroke has no fill, a blend mode is not Normal, or a centre or outside stroke is under 100%; inner shadows have none.
- [moderate] **A bound effect colour takes the variable's alpha, and an alias carries none of its own.** Binding an effect's colour to an opaque variable drops the effect's own opacity: a shadow set to 30% and bound to a solid grey rendered at 100% (tested with the plugin API, November 2026), and a `VariableAlias` holds only `type` and `id` ([VariableAlias](https://developers.figma.com/docs/plugins/api/VariableAlias/)). A shadow colour therefore needs a variable whose value already holds the alpha.
- [moderate] **A bound paint keeps its own colour as well as the alias, so seed it with the variable's value.** `setBoundVariableForPaint` returns a copy of the paint holding the alias ([setBoundVariableForPaint](https://developers.figma.com/docs/plugins/api/figma-variables/#setboundvariableforpaint)), and the copy's own `color` and `opacity` stay whatever the base paint held: a border bound to a 12% grey from a black base paint exported grey but showed black on the maintainer's canvas (tested with the plugin API, November 2026). Build the base paint from `variable.resolveForConsumer(node)`. A border added to an existing frame grows it while `strokesIncludedInLayout` is on, so a bordered variant beside unbordered ones turns it off to keep their size.
- [contested] **The ring inside the shadow token, or a separate stroke or border.** Inside: Primer's floating tokens open with `0 0 0 1px`, and its Overlay adds `@media (forced-colors: active) { outline: 1px solid transparent }` ([`@primer/react` 37.31.0 `Overlay` CSS](https://cdn.jsdelivr.net/npm/@primer/react@37.31.0/lib/Overlay/Overlay-40e80d0e.css)); Atlassian's overlay carries a `0 0 1px` edge in light and a `#BDBDBD` 12% ring in dark, and its popup sets no border ([`@atlaskit/popup` 4.26.0 `popper-wrapper.compiled.css`](https://cdn.jsdelivr.net/npm/@atlaskit/popup@4.26.0/dist/cjs/popper-wrapper.compiled.css)); Radix's `--shadow-5` holds its ring, and its surface Card is `box-shadow: 0 0 0 1px var(--gray-a5)` ([`@radix-ui/themes` 3.3.0 `components.css`](https://cdn.jsdelivr.net/npm/@radix-ui/themes@3.3.0/components.css)); Geist's materials end with one. Separate: Fluent 2's shadows hold no ring, and its menu, dialog and popover add `border: 1px solid colorTransparentStroke` ([`@fluentui/react-menu` 9.25.10 `useMenuPopoverStyles`](https://cdn.jsdelivr.net/npm/@fluentui/react-menu@9.25.10/lib/components/MenuPopover/useMenuPopoverStyles.styles.js), [`react-dialog` 9.18.7](https://cdn.jsdelivr.net/npm/@fluentui/react-dialog@9.18.7/lib/components/DialogSurface/useDialogSurfaceStyles.styles.js), [`react-popover` 9.14.11](https://cdn.jsdelivr.net/npm/@fluentui/react-popover@9.14.11/lib/components/PopoverSurface/usePopoverSurfaceStyles.styles.js)); Carbon's shadow is one drop, its high-contrast mixin a transparent outline, and its modal a real `border: 1px solid $border-subtle-01` ([`_high-contrast-mode.scss`](https://cdn.jsdelivr.net/npm/@carbon/styles@1.121.0/scss/utilities/_high-contrast-mode.scss), [`_modal.scss`](https://cdn.jsdelivr.net/npm/@carbon/styles@1.121.0/scss/components/modal/_modal.scss)); Material web's menu has no ring and takes a `CanvasText` border under forced colours, its dialog a `2px solid WindowText` outline ([`_menu.scss`](https://cdn.jsdelivr.net/npm/@material/web@2.5.0/menu/internal/_menu.scss), [`_dialog.scss`](https://cdn.jsdelivr.net/npm/@material/web@2.5.0/dialog/internal/_dialog.scss)); Polaris draws its card edge as an inset bevel. No system documents why. In CSS, an outside stroke is `box-shadow: 0 0 0 1px` or `outline` ([figma handoff: strokes](../../code/figma-handoff.md#strokes-borders-outlines-and-shadows)), shadows do not affect layout ([CSS Backgrounds 3 §6.1.3](https://www.w3.org/TR/css-backgrounds-3/#shadow-layers)), and `box-shadow` computes to `none` in forced colours ([CSS Color Adjustment 1 §3.1](https://drafts.csswg.org/css-color-adjust-1/#forced-colors-properties)), so the ring-in-token systems above add a forced-colours outline or border beside it. In Figma a stroke style holds colour only: "You can only create and apply color styles to strokes. There isn't a way to save a stroke's other properties, like weight and position, as a style." ([Figma help: apply and adjust stroke properties](https://help.figma.com/hc/en-us/articles/360049283914)); stroke weight, and an effect's colour and spread, can each be bound to variables ([Plugin API update 82](https://developers.figma.com/docs/plugins/updates/2023/12/06/version-1-update-82/), 6 December 2023). A ring held in the shadow token is dropped when the shadow is swapped for a hover value, unless the hover token carries it too.

**Check**
- *Script:* could flag shadows and radii not bound to tokens, raised surfaces without their paired shadow, a component's radius against its role mapping, inner radius larger than outer, and shadow-only separation. figma-standard rule 29 already requires radius and stroke bound in a component.
- *Judgement:* does each lifted surface actually sit above the page?

**Sources:** Atlassian's values are 2–12px; [material-web](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-shape.scss) runs 4–28px. Values are brand; the role mapping is Atlassian's, and the values are the project's. Shadows from [Material Web `_elevation.scss`](https://github.com/material-components/material-web/blob/main/elevation/internal/_elevation.scss) and [tokens v0_192](https://github.com/material-components/material-web/tree/main/tokens/versions/v0_192), [Fluent 2 elevation](https://fluent2.microsoft.design/elevation), [Primer `light.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.0/dist/css/functional/themes/light.css), [Polaris `shadow.ts`](https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/themes/base/shadow.ts), [`@atlaskit/tokens` 20.11.0](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.11.0/dist/cjs/artifacts/themes/atlassian-light.js) and its [legacy theme](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.11.0/dist/cjs/artifacts/themes/atlassian-legacy-light.js), [Carbon `_box-shadow.scss`](https://cdn.jsdelivr.net/npm/@carbon/styles/scss/utilities/_box-shadow.scss), [Ant Design `alias.ts`](https://github.com/ant-design/ant-design/blob/master/components/theme/util/alias.ts) and [Radix Themes `tokens.css`](https://cdn.jsdelivr.net/npm/@radix-ui/themes/tokens.css). The per-role values, ratios and profiles were read on 16 December 2026 from [`@material/web` 2.5.0 `_elevation.scss`](https://cdn.jsdelivr.net/npm/@material/web@2.5.0/elevation/internal/_elevation.scss), [`@fluentui/tokens` 1.0.0-alpha.25 `shadows.js`](https://cdn.jsdelivr.net/npm/@fluentui/tokens@1.0.0-alpha.25/lib/utils/shadows.js) with [`lightColor.js`](https://cdn.jsdelivr.net/npm/@fluentui/tokens@1.0.0-alpha.25/lib/alias/lightColor.js), [`@adobe/spectrum-tokens` 15.9.1 `color-aliases.json`](https://cdn.jsdelivr.net/npm/@adobe/spectrum-tokens@15.9.1/src/color-aliases.json), [`antd` 6.7.4 `alias.js`](https://cdn.jsdelivr.net/npm/antd@6.7.4/es/theme/util/alias.js) and [dark `colors.js`](https://cdn.jsdelivr.net/npm/antd@6.7.4/es/theme/themes/dark/colors.js), [`@carbon/styles` 1.121.0 `_box-shadow.scss`](https://cdn.jsdelivr.net/npm/@carbon/styles@1.121.0/scss/utilities/_box-shadow.scss) and [`@carbon/themes` 11.87.0](https://cdn.jsdelivr.net/npm/@carbon/themes@11.87.0/lib/index.js), [`@primer/primitives` 11.10.1 `light.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.1/dist/css/functional/themes/light.css) and [`dark.css`](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.1/dist/css/functional/themes/dark.css), [`@atlaskit/tokens` 20.15.2 tokens-raw light](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.15.2/dist/cjs/artifacts/tokens-raw/atlassian-light.js) and [dark](https://cdn.jsdelivr.net/npm/@atlaskit/tokens@20.15.2/dist/cjs/artifacts/tokens-raw/atlassian-dark.js), [`@shopify/polaris-tokens` 9.4.2 `styles.css`](https://cdn.jsdelivr.net/npm/@shopify/polaris-tokens@9.4.2/dist/css/styles.css) with component use from [`@shopify/polaris` 13.9.5 `styles.css`](https://cdn.jsdelivr.net/npm/@shopify/polaris@13.9.5/build/esm/styles.css), [`@radix-ui/themes` 3.3.0 `tokens/base.css`](https://cdn.jsdelivr.net/npm/@radix-ui/themes@3.3.0/tokens/base.css) and [`components.css`](https://cdn.jsdelivr.net/npm/@radix-ui/themes@3.3.0/components.css), [`tailwindcss` 4.3.5 `theme.css`](https://cdn.jsdelivr.net/npm/tailwindcss@4.3.5/theme.css) with shadcn's [new-york-v4 components](https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/new-york-v4/ui), [`@twilio-paste/design-tokens` 10.15.0 light](https://cdn.jsdelivr.net/npm/@twilio-paste/design-tokens@10.15.0/dist/tokens.custom-properties.css) and [dark](https://cdn.jsdelivr.net/npm/@twilio-paste/design-tokens@10.15.0/dist/themes/dark/tokens.custom-properties.css) (descriptions in [`tokens.raw.json`](https://cdn.jsdelivr.net/npm/@twilio-paste/design-tokens@10.15.0/dist/themes/dark/tokens.raw.json)), [`gestalt-design-tokens` 177.0.12 vr-theme](https://cdn.jsdelivr.net/npm/gestalt-design-tokens@177.0.12/dist/css/vr-theme/variables.css) and [dark](https://cdn.jsdelivr.net/npm/gestalt-design-tokens@177.0.12/dist/css/vr-theme/variables-dark.css), [`@salesforce-ux/design-system` 2.264.3 `hooks.custom-props.scss`](https://cdn.jsdelivr.net/npm/@salesforce-ux/design-system@2.264.3/design-tokens/dist/hooks.custom-props.scss), [`@cloudscape-design/components` 3.0.1440 theming](https://cdn.jsdelivr.net/npm/@cloudscape-design/components@3.0.1440/internal/generated/theming/index.js), [`@chakra-ui/react` 3.38.0 `shadows.js`](https://cdn.jsdelivr.net/npm/@chakra-ui/react@3.38.0/dist/esm/theme/semantic-tokens/shadows.js), [Untitled UI `theme.css`](https://github.com/untitleduico/react/blob/main/styles/theme.css), [Vercel Geist materials](https://vercel.com/geist/materials), [`@mantine/core` 9.9.1 `styles.css`](https://cdn.jsdelivr.net/npm/@mantine/core@9.9.1/styles.css), [`baseui` 18.2.0 `lighting.js`](https://cdn.jsdelivr.net/npm/baseui@18.2.0/themes/shared/lighting.js), [`@shoelace-style/shoelace` 2.20.1 light](https://cdn.jsdelivr.net/npm/@shoelace-style/shoelace@2.20.1/dist/themes/light.css) and [dark](https://cdn.jsdelivr.net/npm/@shoelace-style/shoelace@2.20.1/dist/themes/dark.css), and [`@awesome.me/webawesome` 3.16.0 `default.css`](https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist/styles/themes/default.css). Geist's dark values come from its dark-theme selector as read, not confirmed in its docs. Material's and Fluent's key-plus-ambient share one lineage and count once; Primer's, Atlassian's and Polaris's routes are independent. Borders over shadows in dense UI is the best-supported claim (Atlassian, Carbon, Primer, and Polaris's mobile theme setting `--p-shadow-100` to `none`); tinting has no convergence. No study tests shadow steps, layers or tint.

---

## Materials and translucency

A material is a surface fill that lets what is behind it through, blurred: a frosted bar, Apple's Liquid Glass, Microsoft's Acrylic. It extends [surfaces and elevation levels](#surfaces-and-elevation-levels), whose levels stay opaque; an alpha fill on a small part is that section's translucent neutral, not a material.

**Use when**
- [strong] A surface floats over content that scrolls or moves under it and the reader gains from glimpsing it: a bar over a feed, a menu, a sheet over a photo. Apple puts Liquid Glass on "a distinct functional layer for controls and navigation" ([Apple materials](https://developer.apple.com/design/human-interface-guidelines/materials)) and keeps it out of the content layer; Microsoft keeps Acrylic to transient light-dismiss surfaces (menus, flyouts, combo-box drop-downs) and makes Mica, the window base, opaque. Cards, panels and dialogs in the content stay opaque.
- [moderate] On the web, rarely. Material Web, Atlassian, Primer and GOV.UK ship no `backdrop-filter`; Carbon's one blur is its AI label's action bar; Ant Design 6 offers an opt-in 4px blur on the modal's mask, behind the dialog, not on it; Radix Themes blurs only `Card` and `Table` (`blur(64px)`) and keeps menus, popovers and dialogs solid. Without a native shell to match (a web view in an iOS or Windows app) or content scrolling under fixed chrome (a media app, a map, a photo library), ship no material.

**What good looks like**
- [strong] A translucent surface that holds text is blurred; one that can't be blurred is opaque. Alpha alone lets every edge behind run through the letters; blur keeps the colour and drops the detail.
- [strong] Every material has an opaque twin near its average colour, with a real border, used when transparency is reduced: Windows drops Acrylic to solid when Transparency effects are off, in Battery Saver, on low-end hardware and (background acrylic) in an inactive window, and Mica falls back to `SolidBackgroundFillColorBase`.
- [required] Text on a material passes contrast against the worst backdrop that can reach it, not the mock-up's: black under a light material, white under a dark one (1.4.3).

**How**
- [strong] **On Apple platforms, map surfaces to the system's materials by role.** The standard materials run `ultraThin`, `thin`, `regular` (the default), `thick`, plus SwiftUI's `ultraThick` and `bar`; Apple publishes no opacities and says not to pick one for the colour it seems to give. Thicker keeps text, thinner keeps context. Text on a material takes the vibrant label colours, never fixed greys, and no quaternary label on the thinnest.
- [strong] **Liquid Glass: regular wherever text sits on it; clear only over photos and video,** with a dark dimming layer at 35% behind it when the media is bright. A transient control in content (a slider, a toggle) takes the glass only while touched. The HIG says a person's preferred look, Reduce Transparency and Increase Contrast all change the rendering: a system has to work at whatever thickness the user picks.
- [weak] iOS 26.1 lets a person choose a Clear or a more opaque Tinted Liquid Glass (reported from beta 4: [MacRumors, 20 Oct 2025](https://www.macrumors.com/2025/10/20/ios-26-1-liquid-glass-toggle/)).
- [strong] **On Windows, Mica for the window base and Acrylic only for brief surfaces.** No desktop acrylic on large backgrounds, no two acrylic panes side by side, no accent-coloured text on acrylic. Fluent 2 names a fourth material, Smoke, the translucent black behind a modal; on the web Fluent ships it as `colorBackgroundOverlay` and no Acrylic or Mica token.
- [moderate] **The secondary text sets the thickness.** Over black, white at 70% composites to `#b2b2b2`: Radix `slate12` `#1c2024` reads 7.8:1, `slate11` `#60646c` 2.8:1 and fails; at 88% white the secondary reaches 4.5:1. A dark material, `#16181d` at 72% over white, gives `#edeef0` 6.1:1 and `#b0b4ba` 3.4:1, and needs about 80%. An accent link (`#1f5fbf`) on the 70% card over black is 2.9:1. Thicken rather than recolour, which keeps the hierarchy. [Accessibility: colour independence and contrast](accessibility.md#colour-independence-and-contrast) holds the general rule for composited colour.
- [weak] **Keep blurred surfaces small.** A backdrop blur re-samples what is behind it whenever that moves, on the GPU; Microsoft cites power and battery for Acrylic, and Mica samples the wallpaper once to avoid it. Blur bars and menus, not page-sized panels, never animate the radius, don't nest one blurred surface in another, and try the scroll on the weakest machine the users have; no benchmark was found.

**Cases**
- A frosted header at white 70% looks right over a pale screenshot → a dark photo scrolled under it drops the grey `Last synced` line to about 2.8:1; thicken to about 88%, or set it in the primary text colour.
- A white card at 70% over a busy backdrop, no blur → the stripes behind run through the text; blur it or make it opaque.
- A Now playing card frosted inside a list of album cards → glass in the content layer; opaque, and the glass goes on the bars.
- A material panel inside a wrapper with `opacity: 0.9` for a fade → the wrapper is the backdrop root, nothing of the page is blurred, and the panel is a plain 70% fill.
- A Figma layer with a background blur and a 100% fill → Figma shows no blur; CSS would run the blur behind an opaque fill and show nothing either.

**Accessibility**
- [required] [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) for every text colour on the material, composited over black for a light material and over white for a dark one.
- [required] Honour the platform's reduced-transparency setting: Reduce Transparency on macOS and iOS (`accessibilityReduceTransparency` in SwiftUI, under which [Apple](https://developer.apple.com/documentation/swiftui/environmentvalues/accessibilityreducetransparency) asks for opaque backgrounds), Transparency effects on Windows. In forced colours the fill is replaced ([CSS Color Adjust 1](https://www.w3.org/TR/css-color-adjust-1/#forced-colors-properties)), so the fallback carries a real border, not the material's white hairline.
- [strong] The web's `prefers-reduced-transparency` (Media Queries Level 5, experimental on MDN) reaches Chrome and Edge from 118 and Firefox only behind a preference, and no Safari (as of November 2026), so a Mac user's Reduce Transparency is invisible to a WebKit page.

**Build**
- [required] The opaque fallback is the default and the material is added only where the browser says the person has not asked for less: `prefers-reduced-transparency` is outside Baseline, so it ships behind its own test with the opaque path intact (code-standard rule 68):

  ```css
  .toolbar { background: var(--material-chrome-fallback); border-bottom: 1px solid var(--border-subtle); }
  @media (prefers-reduced-transparency: no-preference) {
    @supports (backdrop-filter: blur(1px)) {
      .toolbar {
        background: var(--material-chrome-fill);
        backdrop-filter: blur(var(--material-chrome-blur)) saturate(var(--material-chrome-saturate));
        border-bottom-color: var(--material-chrome-edge);
      }
    }
  }
  ```

  Written the other way round (material by default, a `reduce` override), Safari never matches and keeps the glass.
- [required] `backdrop-filter` blurs only back to the nearest backdrop root: an ancestor with a filter, `opacity` below 1, a mask, a clip path, a blend mode or its own backdrop filter ([MDN `backdrop-filter`](https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter)). A component with a material notes that it must not sit inside one. Unprefixed in Chrome 76, Firefox 103 and Safari 18.
- [required] DTCG 2025.10 has no filter or backdrop type, and blur exists only inside `shadow`: store the blur as a `dimension` and the saturation as a `number` beside the material's fill, and assemble `backdrop-filter` in the transform ([DTCG 2025.10](https://www.designtokens.org/tr/2025.10/format/)). Radix's single `--backdrop-filter-panel: blur(64px)` string is simpler and loses the radius for Figma or a native platform.
- [weak] In Figma, a background blur's radius binds to a number variable and the fill to a colour variable with alpha; Figma's background blur has no saturation, so `saturate` lives in code and its token description says so.

**Check**
- *Script:* could flag `backdrop-filter` outside a `prefers-reduced-transparency: no-preference` block, a material fill token with no opaque fallback token beside it, a translucent surface fill with no blur under text, and a material inside an ancestor with opacity, a filter or a mask; and composite each text colour on the material over black and white.
- *Judgement:* does each translucent surface float over moving content, and would the screen lose anything if it were opaque?

**Sources:** [Apple HIG materials](https://developer.apple.com/design/human-interface-guidelines/materials), [SwiftUI `Material`](https://developer.apple.com/documentation/swiftui/material), [SwiftUI `accessibilityReduceTransparency`](https://developer.apple.com/documentation/swiftui/environmentvalues/accessibilityreducetransparency), [Microsoft Mica](https://learn.microsoft.com/en-us/windows/apps/design/style/mica), [Microsoft Acrylic](https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic), [Fluent 2 material](https://fluent2.microsoft.design/material), [`@radix-ui/themes` 3.3.0 `styles.css`](https://unpkg.com/@radix-ui/themes@3.3.0/styles.css), [`antd` 6.7.0](https://www.npmjs.com/package/antd), [Carbon `_slug.scss`](https://github.com/carbon-design-system/carbon/blob/main/packages/styles/scss/components/slug/_slug.scss), [Media Queries 5](https://www.w3.org/TR/mediaqueries-5/#prefers-reduced-transparency), [MDN `prefers-reduced-transparency`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-transparency), [MDN browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/css/at-rules/media.json), [WebKit bug 175497](https://webkit.org/b/175497), [Figma help: apply effects to layers](https://help.figma.com/hc/en-us/articles/360041488473-Apply-effects-to-layers), [`@figma/plugin-typings`](https://www.npmjs.com/package/@figma/plugin-typings) (`boundVariables.radius`); commentary: [NN/g on Liquid Glass](https://www.nngroup.com/articles/liquid-glass/) (an expert review, no participants) and [MacRumors on iOS 26.1](https://www.macrumors.com/2025/10/20/ios-26-1-liquid-glass-toggle/). Apple and Microsoft draw the same line on separate platforms; the web systems' opacity may partly be one circumstance (late `backdrop-filter` support) repeated. The `no-preference` gate applies code-standard rule 68, to be revisited when WebKit ships the query. No study of reading on blurred surfaces was found; the contrast numbers are WCAG 2 arithmetic.

---

## Iconography

**What good looks like**
- [moderate] One icon set, one stroke weight, one perspective.
- [moderate] A few sizes paired to the type ramp; icon colour matches its text.
- [required] An icon that carries meaning follows code-standard rule 18.
- [required] An icon inside a control follows design-standard rule 9.

**How**
- [weak] [Apple](https://developer.apple.com/design/human-interface-guidelines/icons): icons share "a consistent size, level of detail, stroke thickness (or weight), and perspective", and "match the weights of interface icons and adjacent text."
- [weak] Sizes: [Carbon](https://carbondesignsystem.com/elements/icons/usage/) uses 16px with 14px text and 20px with 16px text, plus 24 and 32. Pick two or three sizes and pair each with a text style.
- [weak] Colour: the same token as the adjacent text, or an icon role; icons have no states of their own, their container does (Carbon).
- [weak] With text: icon before the label for a recognised action, gap from the spacing scale, vertically centred on the text's cap height (optical, judged by eye).
- [weak] Icon-only: only for universally known actions (close, search, more) or where space forces it, always with an accessible name and a tooltip where the meaning is not obvious.
- [required] Marks in a control follow design-standard rule 9, drawn by the system rather than the browser's native arrow.

**Cases**
- A select uses the browser's arrow, tight to the right border → a drawn chevron at the field's text inset (design-standard rule 9; the docs-site case behind it, owned here).
- Icons from two libraries in one toolbar, 1.5px and 2px strokes → one set.
- An icon-only "filter" button with a funnel → keep the icon, add the accessible name (code-standard rule 18) and a visible label where space allows.
- A 24px icon beside 14px text → 16px; size the icon to its text style.
- A count badge in a tab sits 4px from the edge while the label sits 12px from the other → the count takes the 12px inset.

**Accessibility**
- [required] [1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html) (A) applies to every icon. Code: code-standard rule 18.
- [required] [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) applies to an icon needed to understand or operate.
- [required] [2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and figma-standard rule 26 measure an icon button's target, not its glyph.

**Build**
- [required] Glyphs, icon-only controls and components with an icon-only shape follow code-standard rule 18.
- [required] Icon size and colour are tokens paired to the text style (`currentColor` for the text's colour); the trailing mark's inset follows design-standard rule 9.
- [weak] Detail: [accessibility: accessible names and descriptions](../../code/accessibility.md#accessible-names-and-descriptions).

**Check**
- *Script:* could flag icon sizes outside the set, mixed libraries (by component key or import path), icon colour not bound to text or icon roles, icon-only controls without a name, and the inset of a control's trailing mark against its leading text inset (design-standard rule 9; tools/ui-check/check.mjs does not measure it yet).
- *Judgement:* is each icon recognisable without its label, and optically centred?

**Sources:** Apple and Carbon agree; Carbon's 4.5:1 for icons is stricter than WCAG (see *Colour roles*).

---

## Imagery and illustration

**What good looks like**
- [weak] An image appears only when it does a job words cannot.
- [weak] The text carries all the information; the image supports it.
- [moderate] Illustrations are simple and work in both themes.
- [required] Every image meets [WCAG 1.1.1](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html), its `alt` per code-standard rule 18.

**How**
- [weak] [GOV.UK images](https://design-system.service.gov.uk/styles/images/): "Only use images if there's a real user need", "written content must contain all the information the user needs", and illustrations "show a simplified image of something complex."
- [weak] Pictograms are illustrations, not interface icons: [Carbon](https://carbondesignsystem.com/elements/pictograms/usage/) sets a 48px minimum and keeps them out of controls.
- [weak] Check each image on the dark theme; provide a dark asset where detail is lost ([Apple](https://developer.apple.com/design/human-interface-guidelines/dark-mode)).
- [weak] Give images an aspect ratio so they reserve space while loading (design-standard rule 2's intent applied to load).
- [weak] Screenshots in docs: crop to the part being explained; text in a screenshot is repeated in the body.

**Cases**
- A hero illustration on a tool's landing screen → remove it unless it explains something; a tool is used, not admired.
- An empty state with a large illustration and no action → keep it small, and put the reason and the action first.
- A diagram whose labels exist only in the image → put the explanation in text; the image becomes a supplement with a short alt.
- A pictogram used as a button icon → an interface icon from the set.
- A white-background PNG on the dark theme → a transparent or dark asset.

**Accessibility**
- [required] [1.1.1](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html) (A): alternatives; code-standard rule 18 for empty alt on decoration.
- [required] [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) applies to parts of a graphic needed to understand it.

**Build**
- [required] Every `img` has its `alt` per code-standard rule 18, and `width`/`height` or `aspect-ratio` so it reserves space.
- [weak] Detail: [HTML semantics: images and alt](../../code/html-semantics.md#images-and-alt) and [performance: images](../../code/performance.md#images).

**Check**
- *Script:* could flag `img` without `alt`, images without dimensions or aspect ratio, pictograms under 48px or inside buttons, and missing dark variants where the project defines them.
- *Judgement:* does this image earn its place, and does its alt say what it shows for this purpose?

**Sources:** GOV.UK, Carbon and Apple agree. Docs and onboarding pages can feel bare without imagery; the sources still ask a job of every image.

---

## Motion

**What good looks like**
- [moderate] Motion explains a change: where something came from, where it went, what changed.
- [moderate] Short durations for small, frequent changes; longer only for large ones.
- [weak] No animation on actions people repeat all day.
- [moderate] Every animation has a reduced-motion form.

**How**
- [weak] Durations: [Carbon](https://carbondesignsystem.com/elements/motion/overview/) defines 70, 110, 150, 240, 400 and 700ms. Use 70–150ms for hover, press and small reveals; 240ms for panels and menus; 400ms or more only for large, rare transitions.
- [weak] Easing: named curves for standard, entrance and exit; productive for tools and docs. Carbon: "Reserve expressive motion for occasional, important moments" ([Carbon motion](https://carbondesignsystem.com/elements/motion/overview/)).
- [weak] [Apple](https://developer.apple.com/design/human-interface-guidelines/motion): "Don't add motion for the sake of adding motion", "Make motion optional", and avoid motion on frequent interactions.
- [weak] Reduced motion: replace movement with a fade or an instant change; do not just shorten it. The base layer holds the `prefers-reduced-motion` block once (see [accessibility in code](../../code/accessibility.md)).
- [required] Motion meets [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) and [2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).

**Cases**
- A filter change slides the whole result list in → no motion, or a short fade; the reader is reading, and the layout holds still (design-standard rule 2).
- A disclosure opens over 600ms → 150–240ms.
- A parallax hero on scroll → remove, or disable under reduced motion; scroll-linked motion is the vestibular trigger.
- An auto-advancing carousel → a pause control, or no auto-advance ([carousel: *Auto-rotation*](../components/carousel.md#auto-rotation)).

**Accessibility**
- [moderate] [2.3.3 Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) (AAA, adopted here): met by *Build*'s reduced-motion block.
- [required] [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) (A) and [2.3.1 Three Flashes](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) (A).

**Build**
- [weak] Durations and easings are motion tokens; the base layer holds the `prefers-reduced-motion` block once and swaps movement for a fade or none.
- [weak] Detail: [tokens: motion tokens](../../code/tokens.md#motion-tokens) and [accessibility: reduced motion and colour scheme in code](../../code/accessibility.md#reduced-motion-and-colour-scheme-in-code).

**Check**
- *Script:* could flag durations and easings not from tokens, durations above a ceiling for interface feedback, and animations or transitions with no `prefers-reduced-motion` rule covering them.
- *Judgement:* does each motion help the reader follow a change, or is it decoration?

**Sources:** Carbon and Apple agree. WCAG makes reduced motion AAA; Carbon and Apple ask for it on every animation.

---

## Data visualisation basics

**What good looks like**
- [weak] Charts and tables are drawn from the same visual system as the rest of the page: palette roles, type styles, spacing and grey for context.
- [weak] Choosing and drawing a chart is [data visualisation: choosing a chart by its job](../patterns/data-visualisation.md#choosing-a-chart-by-its-job) and [data visualisation: colour by job](../patterns/data-visualisation.md#colour-by-job); a fixed set of attributes in a table is columns ([tables](../patterns/tables.md#a-fixed-set-of-attributes-as-columns), design-standard rule 8).

**How**
- [weak] Chart colours are their own palette, kept apart from status roles (*Colour roles*) and redefined per theme (*Theming*); light grey gridlines, at most about ten; units in the axis title, not in every tick.
- [weak] The construction rules (chart type, palette order, series limits, legends, axes) live in data, which owns them.

**Cases**
- A heatmap uses the categorical palette for magnitudes → a sequential palette ([data visualisation: colour by job](../patterns/data-visualisation.md#colour-by-job)).

**Accessibility**
- [required] As in [data visualisation: colour by job](../patterns/data-visualisation.md#colour-by-job) (1.4.11, 1.4.1) and [data visualisation: long descriptions and data tables](../patterns/data-visualisation.md#long-descriptions-and-data-tables) (1.1.1).

**Build**
- [moderate] A chart is a `figure` with a `figcaption` and its data in a table beside it; chart colours are their own tokens per theme. Detail: [HTML semantics: charts in markup](../../code/html-semantics.md#charts-in-markup).

**Check**
- *Script:* as in the data sections. *Judgement:* does the chart look like part of the page's system?

**Sources:** as linked from data.

---

## Visual states of controls

**What good looks like**
- [moderate] Every interactive control draws rest, hover, focus, pressed and disabled, plus selected where it holds a value.
- [required] States follow figma-standard rule 31; pressed is stronger than hover.
- [required] Focus meets [WCAG 2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) as a ring, seen on every surface, separate from hover.
- [required] Selected meets [WCAG 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html).

**How**
- [moderate] *Hover:* a hint. A translucent state layer over the control in its content colour, with opacity as a token: [Material](https://github.com/material-components/material-web/blob/main/tokens/versions/latest/sass/_md-sys-state.scss) uses 0.08, [eBay](https://playbook.ebay.com/design-system/tokens/opacity) 4%. Visible on every surface it sits on; never the only signifier, since touch and keyboard have no hover.
- [moderate] *Focus:* its own ring, outside the state layer. A 2px ring outside the edge with an offset, or 3px when drawn inside, at 3:1 against what it sits on; an offset 2px ring is the passing example of [2.4.13](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html), and an inside ring encloses less area. On a saturated primary button or a second theme, a two-colour ring (two bands of at least 2px). On a text input, the border is the indicator: thicken it or recolour it with a measured change, and show it on click as well as on tab. A focused errored field keeps the normal focus treatment; make the error border quieter instead.
- [moderate] *Pressed:* a stronger state layer (Material 0.10, eBay 8%) or a darker step; immediate, even if the result is slow.
- [required] *Disabled:* reduced emphasis, dimmed once by the host (code-standard rule 62), no hover response. When to disable at all is [interaction: disabled, hidden or read-only](interaction.md#disabled-hidden-or-read-only).
- [required] *Selected:* a persistent change with a second cue: a check, a fill plus a weight change, an underline on a tab. Selected and focused can coincide and must both remain visible (WCAG 1.4.1).
- [weak] *Read-only:* readable at full contrast, visibly not editable; a separate state from disabled ([Carbon](https://carbondesignsystem.com/patterns/disabled-states/)).
- [required] Variant mapping in code: code-standard rule 9; a style switched off must compute off (code-standard rule 40).

**Cases**
- Hover and pressed variants identical to rest in the Figma set → a product bug that leads the queue (figma-standard rule 31).
- A blue ring on a blue primary button → near 1:1 and invisible; a two-colour ring or a white inner band.
- An input focused only under `:focus-visible` → mouse users get nothing; inputs use `:focus`.
- A selected segment shown only by a lighter background → add weight, a check or a stronger fill at 3:1 against the unselected segments.
- A disabled submit button on an incomplete form → [disabled buttons](../components/button.md#disabled-buttons).
- A grey-to-blue border recolour as the only focus cue on an input → often near 1.4:1; thicken the border as well.

**Accessibility**
- [required] [2.4.7 Focus Visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) (AA); [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (AA) for focus and selected indicators; [2.4.11 Focus Not Obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) (AA); [2.4.13 Focus Appearance](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html) (AAA, met by an offset 2px ring).
- [required] Figma components: figma-standard rules 26 and 31. Code: code-standard rules 9, 40 and 62, and [accessibility in code: *Visible focus*](../../code/accessibility.md#visible-focus).

**Build**
- [required] States follow code-standard rule 9: `:hover` inside `@media (hover: hover)`, and `:focus` on text inputs.
- [required] The disabled dim follows code-standard rule 62; a removed outline, code-standard rule 40.
- [weak] Detail: [CSS architecture: interaction states](../../code/css-architecture.md#interaction-states) and [accessibility: visible focus](../../code/accessibility.md#visible-focus).

**Check**
- *Script:* figma-components-audit checks every non-rest state against its Rest sibling (figma-standard rule 31). On a page, could force `:hover`, `:active`, `:focus-visible` and `[disabled]` in a headless browser and assert each computes differently from rest, measure focus-ring contrast against the surface and the component, and flag `outline: none` without a replacement.
- *Judgement:* is each state noticeable on every surface and in every theme, and does every disabled control say why?

**Sources:** WCAG does not require hover to be visible, and 1.4.11 treats it as supplementary, so no 3:1; figma-standard rule 31 has each state draw differently from rest. Thickness: AA sets none; the offset 2px ring is 2.4.13's passing example. Disabling is settled in [interaction: disabled, hidden or read-only](interaction.md#disabled-hidden-or-read-only). State words and the five ways systems store states are in [token-taxonomy: interaction states](../../code/token-taxonomy.md#interaction-states).

---

## Consistency and reuse of the system

**What good looks like**
- [strong] Every element on a page is a system component or built only from system tokens.
- [strong] The same problem gets the same solution everywhere, down to one page header, one table and one filter; a divergence states its reason. Shopify: "Templates are full-page layouts for paths and functionality found in most Shopify apps. Use one as your starting point" ([Shopify App Home patterns](https://shopify.dev/docs/api/app-home/patterns)); Atlassian: "Use a page header to create a consistent experience at the top of a full page" ([Atlassian page header](https://atlassian.design/components/page-header/usage)); Carbon's shell gives "shared interaction patterns that create a consistent experience across products" ([Carbon UI shell header](https://carbondesignsystem.com/components/UI-shell-header/usage/)); NN/g: systems "should use the same patterns everywhere inside the system", and "Consistency doesn't happen by itself, but requires an active process" ([NN/g consistency and standards](https://www.nngroup.com/articles/consistency-and-standards/)).
- [required] Sizes, colours, radii and spacings follow code-standard rule 22.
- [moderate] Brand lives in the accent on the primary action, the typeface and the voice.

**How**
- [required] Before drawing or coding something new, search the library; extend a component through its properties, or per code-standard rule 38, before forking it.
- [required] In Figma, instances and values follow figma-standard rules 27 and 29; in code, pages and literals follow code-standard rules 4 and 22.
- [weak] A real new need becomes a component or a variant in the system, then the page uses it. A second copy of a pattern is the moment to promote it.
- [moderate] Brand: [Apple branding](https://developer.apple.com/design/human-interface-guidelines/branding), "Ensure branding always defers to content"; [Fluent](https://fluent2.microsoft.design/design-principles) pairs "Built for focus" with "A little personality goes a long way." Keep expressive type and motion for marketing pages.
- [weak] Consistent, not uniform: two filters that look alike behave alike; a screen that needs a different solution says why in the design notes.

**Cases**
- A page draws its own button with a 10px radius because the system's looked heavy → use the system button; if it really is heavy, change the system.
- A detached instance in a Figma screen with a tweaked fill → reattach and use a variant (figma-standard rule 27).
- Three cards on three pages with slightly different padding → one card component.
- Table rows are 53, 45 and 49px on three pages, and inputs have a 4px radius where every other control has 8 → one row height per density and one radius per role ([*One size scale per screen*](#one-size-scale-per-screen), [*Elevation, borders, radius and shape*](#elevation-borders-radius-and-shape)).
- Three list pages show a filter three ways and a destructive action three ways → one filter component and one row-action treatment, used on every page.
- A one-off purple for a "beta" badge → a role token in the system or an existing role.
- A team restyles the primary button in brand gradient → the accent role on the system button; GOV.UK's reason is maintenance and accessibility ([extending and modifying](https://design-system.service.gov.uk/get-started/extending-and-modifying-components/)).

**Accessibility**
- [required] [3.2.4 Consistent Identification](https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html) (AA) applies to every reused control. A one-off control also skips the states and focus ring the system component already carries.

**Build**
- [required] One coded component per system component; callers and pages adjust it per code-standard rules 38 and 4.
- [required] Literals follow code-standard rule 22. Detail: [figma handoff: the component inventory](../../code/figma-handoff.md#the-component-inventory) and [CSS architecture: custom properties](../../code/css-architecture.md#custom-properties).

**Check**
- *Script:* could flag detached instances and local overrides in Figma, CSS that targets a component's internals from a page, values off the token set, and near-duplicate components. figma-components-audit already checks bindings (figma-standard rule 29) and detached copies (figma-standard rule 27).
- *Judgement:* is this one-off a real new need, and if so, has it gone back into the system?

**Sources:** Apple, Fluent, GOV.UK and the principles agree. GOV.UK has no written rule against restyling buttons; GOV.UK's pages give the reasons: maintenance, accessibility and evidence.
