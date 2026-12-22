# Image viewer: lightbox, zoom and gallery

Viewing an image larger than the page shows it: opening it in an overlay from its thumbnail (the lightbox), zooming and panning inside it, and moving between images that belong together. The overlay is a modal dialog, so how a dialog takes focus, traps it, gives it back and is dismissed is [`../components/modal-dialog.md`](../components/modal-dialog.md) ([focus](../components/modal-dialog.md#focus-in-trapped-returned), [Escape and backdrop click](../components/modal-dialog.md#escape-backdrop-click-and-one-at-a-time)); which surface to choose is [dialogs: *Choosing the surface*](dialogs.md#choosing-the-surface); pinch, drag and their single-pointer twins are [interaction: *Gestures and drag*](../design/interaction.md#gestures-and-drag); what hover may show is [interaction: *Hover-only affordances*](../design/interaction.md#hover-only-affordances); the image's text alternative is the image's own. This page holds what is particular to viewing images. The systems found shipping a viewer are Elastic, Ant Design, SAP UI5 and Atlassian's media viewer package; the other systems the knowledge base usually cites were not checked for one.

## Lightbox: an image larger, in an overlay

**Use when / don't use**
- [strong] An image shown smaller than it needs to be read (a screenshot, a diagram, a product photo) opens larger in a modal overlay from the image itself. Elastic's `EuiImage` with `allowFullScreen` wraps the image in a button that opens it full screen ([Elastic `image_button.tsx`](https://github.com/elastic/eui/blob/main/packages/eui/src/components/image/image_button.tsx)); Ant Design's `Image` opens a preview ([Ant Design Image](https://ant.design/components/image)); SAP UI5's `LightBox`: "The most common use case is to click on an image thumbnail to view it in bigger size" ([UI5 `LightBox.js`](https://github.com/SAP/openui5/blob/master/src/sap.m/src/sap/m/LightBox.js)); Atlassian's media viewer opens attachments over the page ([`@atlaskit/media-viewer` 54.15.2](https://cdn.jsdelivr.net/npm/@atlaskit/media-viewer@54.15.2/dist/esm/navigation.js)).
- [weak] Not for an image already shown at its natural size or one that is decorative: UI5 states the control's purpose as showing "an image in its original size as long as this is possible", so it adds nothing where the page already does (UI5 `LightBox.js`, above).

**How**
- [moderate] **It opens fitted to the screen, never larger than the image.** UI5: "display an image in its original size as long as this is possible. On smaller screens images are scaled down to fit" (UI5 `LightBox.js`, above); Atlassian's viewer has a "Fit to screen" control ([Atlassian `media-ui` messages](https://cdn.jsdelivr.net/npm/@atlaskit/media-ui@latest/dist/esm/messages.js)).
- [strong] **A visible close, and Escape.** UI5's close button "has to have text in it" (UI5 `LightBox.js`, above); Atlassian's viewer carries a "Close" control ([Atlassian `media-ui` messages](https://cdn.jsdelivr.net/npm/@atlaskit/media-ui@latest/dist/esm/messages.js)); Ant Design's preview has a close button and closes on Escape ([rc-image `Preview/index.tsx`](https://github.com/react-component/image/blob/master/src/Preview/index.tsx), the component Ant Design's `Image` is built on); Elastic's closes on Escape and shows a full-screen-exit icon ([Elastic `image_fullscreen_wrapper.tsx`](https://github.com/elastic/eui/blob/main/packages/eui/src/components/image/image_fullscreen_wrapper.tsx)).
- [strong] **A click on the backdrop closes it.** Elastic's focus trap closes on `onClickOutside`; Ant Design's preview has `maskClosable`, on by default (rc-image, above); and Atlassian closes when the click lands on the overlay itself, not on the image ([Atlassian `closeOnDirectClick.js`](https://cdn.jsdelivr.net/npm/@atlaskit/media-viewer@54.15.2/dist/esm/utils/closeOnDirectClick.js)).
- [moderate] **The page behind is dimmed and does not scroll.** Elastic renders the image on an overlay mask with `scrollLock` (`image_fullscreen_wrapper.tsx`, above); Ant Design's preview sits on a mask (Ant Design Image, above).
- [moderate] **The caption comes with it.** Elastic shows the image's caption under it in the overlay (`image_fullscreen_wrapper.tsx`, above); UI5 makes a title mandatory and takes a subtitle (UI5 `LightBox.js`, above).
- [weak] **The thumbnail shows it opens.** Elastic draws a full-screen icon on the image (`image_button.tsx`, above).
- [weak] **A failed image says so in the overlay.** UI5: "If the image doesn't load in 10 seconds, an error is displayed" (UI5 `LightBox.js`, above).

**Cases**
- A screenshot in documentation, shown at 600px wide, its text unreadable → a lightbox from the screenshot, opening fitted to the screen.
- A 400px photo shown at 400px, with a lightbox → no lightbox; it opens no larger.
- A lightbox with only an icon in a corner and no name → a named Close button, and Escape.
- A dark overlay that scrolls the page behind when the wheel turns → lock the page's scroll while it is open.

**Accessibility**
- [required] 1.1.1 Non-text Content: the enlarged image keeps the thumbnail's text alternative; it is the same image.
- [required] 4.1.2 Name, Role, Value: the overlay is a dialog with a name. Ant Design's preview is `role="dialog"` with `aria-modal="true"` and `aria-label` set to the image's alt (rc-image, above); Elastic names its `figure` by the caption's text (`image_fullscreen_wrapper.tsx`, above); UI5 announces the title and subtitle as the enlarged image (UI5 `LightBox.js`, above).
- [required] 2.1.1 Keyboard: the thumbnail is a control reached by Tab; Elastic renders it as a `button type="button"` around the image (`image_button.tsx`, above).
- [required] 2.4.3 Focus Order: focus moves into the overlay, stays there and returns to the thumbnail ([modal dialog: focus](../components/modal-dialog.md#focus-in-trapped-returned)); Elastic and Ant Design trap focus (`EuiFocusTrap`; Ant Design's `focusTrap`, default on).
- [weak] Elastic reads its exit instructions, "Press Escape or click to close image fullscreen mode" ([Elastic `image_button.tsx`, raw](https://raw.githubusercontent.com/elastic/eui/main/packages/eui/src/components/image/image_button.tsx)), before the alt text, so a screen-reader user hears how to leave before a long description.

**Build**
- [required] *Elements:* the thumbnail is a link to the full-size file, so it works without script (code-standard rule 20); the script turns its activation into opening a `dialog` with `showModal()` (code-standard rule 8) holding a `figure` with the `img` and its `figcaption`, and a Close `button`.
- [strong] *Name:* the `dialog` is named by the caption through `aria-labelledby`, or by the image's alt where there is no caption, as Ant Design and Elastic do (above), and as the [APG modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) names a dialog by its title.
- [required] *Keyboard:* Escape closes, which a native `dialog` does (code-standard rule 8); focus starts on the Close button or the dialog and returns to the thumbnail ([modal dialog: focus](../components/modal-dialog.md#focus-in-trapped-returned)).
- [moderate] *States:* the page's scroll is locked while the dialog is open, as Elastic's `scrollLock` does (above); a native modal `dialog` makes the page behind inert.

**Check**
- *Script:* could assert every lightbox thumbnail is an `a[href]` or a `button`, the open overlay is a `dialog` with a non-empty accessible name, Escape closes it, and focus returns to the thumbnail.
- *Judgement:* Is the image too small to read where it sits, so that opening it larger earns its overlay?

**Sources.** Elastic's `EuiImage` source, Ant Design's Image docs and the rc-image source it is built on, SAP UI5's `LightBox` source and Atlassian's `@atlaskit/media-viewer` package, all as linked and read 2026-12-22; the APG modal dialog for naming. Atlassian's viewer is a published package of its products, not a component documented on its design system site. SAP's Fiori guideline page for the light box refused the fetch (HTTP 403), so UI5's source stands for it.

## Zoom and pan inside the viewer

**Use when / don't use**
- [moderate] Zoom past fit when the image holds detail finer than the screen shows at fit (a large diagram, a scan). Atlassian's media viewer zooms in steps from 0.06 to 8 times the size it opened at ([Atlassian `zoomLevel.js`](https://cdn.jsdelivr.net/npm/@atlaskit/media-viewer@54.15.2/dist/esm/domain/zoomLevel.js)); Ant Design's preview to a `maxScale` of 50 by default ([Ant Design Image](https://ant.design/components/image)).
- [weak] A magnifier lens over a thumbnail on hover: no system checked ships one (Elastic, Ant Design, UI5 and Atlassian zoom inside the overlay instead). Where one is built, it repeats what the overlay offers, since keyboard and touch have no hover ([interaction: *Hover-only affordances*](../design/interaction.md#hover-only-affordances)).

**How**
- [moderate] **Zoom in and Zoom out buttons, disabled at their limits, with the level shown.** Atlassian's are disabled when it can zoom no further and show the level as a percentage ([Atlassian `zoomControls.js`](https://cdn.jsdelivr.net/npm/@atlaskit/media-viewer@54.15.2/dist/esm/zoomControls.js)); Ant Design's toolbar has zoom in and zoom out between `minScale` and `maxScale` ([Ant Design Image](https://ant.design/components/image)).
- [moderate] **Zoom moves in steps.** Atlassian's levels are multiples of the opening size (0.06, 0.12, 0.24, 0.48, 1, 1.5, 2, 4, 6 and 8 times it, with 100% added); Ant Design multiplies by 1 + `scaleStep`, 0.5 by default (sources above).
- [moderate] **One action back to fit.** Atlassian's level indicator is a button named "{zoomLevel} zoom, fit to screen" ([Atlassian `media-ui` messages](https://cdn.jsdelivr.net/npm/@atlaskit/media-ui@latest/dist/esm/messages.js)); Ant Design's double-click returns to scale 1 from any zoom, and from 1 zooms one step in at the pointer (rc-image `Preview/index.tsx`, above).
- [weak] **Wheel zoom and drag to pan.** Ant Design zooms on the mouse wheel (`wheel`, default on) and lets the image "be dragged when it is larger than the viewport" (Ant Design Image; its `movable` prop).
- [weak] **Rotate and flip** for photographs taken sideways: Ant Design's toolbar actions only (Ant Design Image, above).

**Cases**
- A floor plan opened in a lightbox, its room labels 4px high at fit → zoom in steps to 200% or more, with buttons.
- Zoom only by pinch or wheel → Zoom in and Zoom out buttons beside the image.
- Pan only by dragging the zoomed image → arrow keys or scrollbars move it too.
- A product photo with a hover magnifier and no other zoom → a lightbox with zoom; the magnifier at most repeats it.

**Accessibility**
- [required] 2.5.1 Pointer Gestures and 2.5.7 Dragging Movements: pinch and wheel have the zoom buttons, and drag-to-pan has a non-drag way (keys, scrollbars or buttons) ([interaction: *Gestures and drag*](../design/interaction.md#gestures-and-drag)).
- [required] 2.1.1 Keyboard: every zoom and pan action works from the keyboard.
- [required] 1.4.4 Resize Text: the viewer's zoom never replaces the browser's own; the page keeps pinch zoom ([responsive: viewport](../../code/responsive.md), which owns the viewport rule).
- [weak] The level is part of a control's name: Atlassian names its fit button with the current percentage, since "the label replaces the visible percentage" (Atlassian `zoomControls.js`).
- [required] 1.4.13 Content on Hover or Focus: a hover magnifier, if built, is dismissable with Escape, hoverable and stays until the pointer leaves ([interaction: *Hover-only affordances*](../design/interaction.md#hover-only-affordances)).

**Build**
- [required] *Elements:* Zoom in, Zoom out and Fit to screen are `button type="button"` with those names (4.1.2); the level is visible text beside them.
- [weak] *Limits:* the zoom buttons are `disabled` at the limits, as Atlassian's are (`zoomControls.js`, above).
- [required] *Pan:* the zoomed image is reachable without dragging (2.5.7); the drag is an enhancement on the same move ([interaction: *Gestures and drag*](../design/interaction.md#gestures-and-drag) builds the single-pointer alternative first, code-standard rule 20).
- [weak] *States:* the level lives on the viewer as an attribute, such as Ant Design's scale (rc-image, above), and resets to fit when the viewer closes, as rc-image's `resetTransform` on close does.

**Check**
- *Script:* could assert the viewer has zoom buttons with names, that the limit button is `disabled` at the limit, and that the page's viewport meta allows zoom.
- *Judgement:* Does the image hold detail that zoom reveals, or is fit enough?

**Sources.** Atlassian's `@atlaskit/media-viewer` zoom source, Ant Design's Image docs and the rc-image source, as linked and read 2026-12-22. Elastic and UI5 open at fit and offer no zoom inside the overlay.

## Several images: previous and next

**Use when / don't use**
- [moderate] Images that belong together (a product's photos, a message's attachments) open in one viewer that moves between them. Ant Design's `PreviewGroup`: "Click the left and right switch buttons to preview multiple images" ([Ant Design Image](https://ant.design/components/image)); Atlassian's media viewer has Previous and Next ([Atlassian `navigation.js`](https://cdn.jsdelivr.net/npm/@atlaskit/media-viewer@54.15.2/dist/esm/navigation.js)).

An auto-advancing carousel is a different thing, and [design: accessibility](../design/accessibility.md) has its case.

**How**
- [moderate] **Left and Right arrow keys move between images.** Ant Design's preview moves on the left and right keys when it has more than one image (rc-image `Preview/index.tsx`, [source](https://github.com/react-component/image/blob/master/src/Preview/index.tsx)); Atlassian binds `ArrowLeft` and `ArrowRight` to Previous and Next (`navigation.js`, above).
- [weak] **No Previous on the first image, no Next on the last.** Atlassian renders each arrow only when there is an image that way (`navigation.js`, above).
- [weak] **The position is shown** ("3 of 12"): Ant Design's `countRender` receives the current image and the total (Ant Design Image, above).
- [weak] **Named for what they move through.** Atlassian names them "Previous attachment" and "Next attachment" behind a feature flag, `Previous` and `Next` otherwise ([Atlassian `navigation.js`](https://cdn.jsdelivr.net/npm/@atlaskit/media-viewer@54.15.2/dist/esm/navigation.js)).

**Cases**
- Eight product photos, each opening its own lightbox → one viewer with Previous and Next, opening at the photo chosen.
- Next shown on the last photo, doing nothing → hide it there.
- Arrow keys that change the image while focus is in a caption's text field → act only when focus is on the viewer or its buttons.

**Accessibility**
- [required] 4.1.2 Name, Role, Value: Previous and Next are named buttons, and the dialog's name follows the image shown.
- [required] 2.1.1 Keyboard: Previous and Next are reachable by Tab; the arrow keys are shortcuts beside them, not the only way.

**Build**
- [required] *Elements:* the thumbnails are a list of links to the full-size files in page order (code-standard rule 20); the viewer's Previous and Next are `button type="button"` (4.1.2), and moving swaps the `img`'s source and alt, the `figcaption` and the position text.
- [moderate] *Keyboard:* a `keydown` handler on the `dialog` moves on `ArrowLeft` and `ArrowRight`, as Ant Design and Atlassian do (above), and leaves the keys alone when focus is in a field.
- [weak] *States:* the position is text in the `figcaption` ("3 of 12"), after Ant Design's count (above).

**Check**
- *Script:* could assert Previous is absent on the first image and Next on the last, that the arrow keys move between images, and that the dialog's name changes with the image.
- *Judgement:* Do these images belong together, so that moving between them in one viewer serves the reader?

**Sources.** Ant Design's Image docs and the rc-image source, and Atlassian's `@atlaskit/media-viewer` navigation source, as linked and read 2026-12-22.
