# Web components

How to build an autonomous custom element that holds up in production: naming and registration, the constructor and lifecycle, attributes and properties, light or shadow DOM, styling from inside a shadow root, rendering once and updating in place, children and slots, wrapping a native control or being one, disabled and focus, events, the element before it is defined, server rendering, typings and the manifest, and stories.

**Implements:** the web-component build of [actions](../ui/patterns/actions.md) and [forms](../ui/patterns/forms.md) controls, and of any component the contract generates.

Which components get a script at all is code-standard rule 8; this page is for the ones that do. The name, autonomy and `no role of its own` are [html-semantics: custom elements](html-semantics.md#custom-elements); when a registered element is earned, light DOM by default and the guarded define are [javascript: web components when they earn them](javascript.md#web-components-when-they-earn-them); escaping is [javascript: escaping and templating safely](javascript.md#escaping-and-templating-safely); restoring focus after a swap is [javascript: re-rendering without losing focus or scroll](javascript.md#re-rendering-without-losing-focus-or-scroll). This page does not repeat them.

## Naming and registration

**What good looks like**
- [strong] One prefix for the whole library, followed by a name that says what the element is.
- [moderate] The element is defined once, by one module, and defining it twice does nothing.
- [weak] The class name and the tag name are derived from each other by one rule.

**How**
- [strong] **Prefix.** The Gold Standard asks for a name "prefixed with a project name, element collection name, organization, or something with semantic meaning" ([Gold Standard: Prefixed Name](https://github.com/webcomponents/gold-standard/wiki/Prefixed-Name)). Shipped systems do: `wa-`, `sp-`, `cds-`, `fluent-`.
- [weak] **Class name.** Catalyst names the class like a built-in, `ThemePickerElement` for `theme-picker`, and keeps it to two words ([Catalyst conventions](https://github.github.io/catalyst/guide/conventions/)).
- [required] **Guarded define.** `customElements.define` throws a `NotSupportedError` if the name is taken ([MDN `define()`](https://developer.mozilla.org/en-US/docs/Web/API/CustomElementRegistry/define)); the guard is in [javascript.md](javascript.md#web-components-when-they-earn-them). The module that defines the element is imported once, by code-standard rule 36.
- [required] **Waiting for a definition.** Code that needs the upgraded element awaits `customElements.whenDefined('ds-tabs')` rather than polling ([MDN `whenDefined()`](https://developer.mozilla.org/en-US/docs/Web/API/CustomElementRegistry/whenDefined)).
- [moderate] **Two versions on one page need a scoped registry.** Every definition lives "in a single, shared registry at `window.customElements`", so two libraries, or two versions of one, cannot both define `ds-tabs`; a registry made with `new CustomElementRegistry()` and passed to `attachShadow({ customElementRegistry })` holds the inner elements' names for that shadow root only, and Chrome lists support in Chrome and Edge 146, Firefox 159 and Safari 26 ([Chrome: scoped registries](https://developer.chrome.com/blog/scoped-registries)). Lion scopes every sub-component to its own shadow root, "allowing multiple version to be used simultaneously" ([Lion without polyfills](https://github.com/ing-bank/lion/blob/master/docs/blog/lion-without-polyfills.md)). It needs shadow DOM, so a light-DOM library keeps the guarded define and one prefix per major version instead.

**Cases**
- Two bundles each import the tabs module and the second throws → guard the define, and fix the duplicate import.
- A micro-frontend loads `ds-button` 2.x while the shell has 3.x, and the guard keeps whichever loaded first → both get the same class; scope the inner elements to a registry per shadow root, or put the major version in the prefix.
- A method called `hidden()` or `focus()` on the class → it shadows `HTMLElement`'s own; Catalyst lists this as an anti-pattern ([Catalyst anti-patterns](https://github.github.io/catalyst/guide/anti-patterns/)). Rename it for what it does.

**Accessibility**
- [required] The tag name is never announced; nothing here reaches a reader except through the semantics inside ([HTML-AAM, autonomous custom element](https://www.w3.org/TR/html-aam-1.0/#el-autonomous-custom-element)).

**Check**
- *Script:* static scan: every `customElements.define` is preceded by a `customElements.get` guard and its tag starts with the library prefix; in Chrome, import the module twice and assert no error.
- *Judgement:* Does the name say what the element is, not how it looks?

**Sources:** as linked.

## The constructor and the lifecycle

**What good looks like**
- [required] The constructor ([HTML: custom element conformance](https://html.spec.whatwg.org/multipage/custom-elements.html#custom-element-conformance)) holds `super()`, private state, perhaps a shadow root or `attachInternals()`.
- [required] Setup that reads attributes or children happens in `connectedCallback`, and survives being run twice ([HTML: custom element conformance](https://html.spec.whatwg.org/multipage/custom-elements.html#custom-element-conformance)).
- [strong] Everything the element added to the outside world (listeners on `document` or `window`, observers, timers) is removed in `disconnectedCallback`.

**How**
- [required] **The spec's constructor rules** are [HTML: custom element conformance](https://html.spec.whatwg.org/multipage/custom-elements.html#custom-element-conformance)'s, and MDN agrees ([MDN: implementing a custom element](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements#implementing_a_custom_element)). The reason: `document.createElement('ds-x')` runs the constructor and must return an element with no attributes; a constructor that adds one throws there.
- [required] **`connectedCallback` runs more than once.** The spec warns of it, and of a queued `connectedCallback` that runs after the element was removed again; check `this.isConnected` ([HTML: custom element conformance](https://html.spec.whatwg.org/multipage/custom-elements.html#custom-element-conformance)). LWC: "If you want code to run one time, write code to prevent it from running twice" ([LWC lifecycle](https://lwc.dev/guide/lifecycle)).
- [required] **Moving.** Moving an element fires `disconnectedCallback` then `connectedCallback`; an element that defines `connectedMoveCallback` and is moved with `moveBefore()` keeps its state instead ([MDN: state-preserving moves](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements#lifecycle_callbacks_and_state-preserving_moves)).
- [strong] **One `AbortController` per connection.** Pass its `signal` to every `addEventListener` made in `connectedCallback`, abort it in `disconnectedCallback` ([MDN `addEventListener` `signal`](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#signal)). One call removes them all, and a reconnect makes a new one.
  ```js
  connectedCallback() {
    this.#ac = new AbortController();
    document.addEventListener('keydown', this.#onKey, { signal: this.#ac.signal });
  }
  disconnectedCallback() { this.#ac.abort(); }
  ```
- [strong] Listeners on the element itself or its own children die with it; the leak is listeners on things that outlive it. LWC: "relying on garbage collection can lead to memory leaks" ([LWC lifecycle](https://lwc.dev/guide/lifecycle)); Carbon releases host and `document` listeners when the element leaves ([Carbon coding conventions](https://raw.githubusercontent.com/carbon-design-system/carbon-custom-elements/HEAD/src/coding-conventions.md)).

**Cases**
- The constructor sets `this.setAttribute('role', 'tablist')` → `document.createElement` throws `The result must not have attributes`; set the default role through `ElementInternals.role` or in `connectedCallback` only if the author has not set one.
- `connectedCallback` builds the inner markup and the element is moved in a sortable list → the markup is built twice; guard first-time setup with a private flag.
- A popover closes on `document` click and the listener stays after the element is removed → abort the connection's controller in `disconnectedCallback`.

**Accessibility**
- [moderate] A listener left behind keeps acting on a dead element: a stray `keydown` handler can swallow keys the page needs (2.1.1 Keyboard).

**Check**
- *Script:* in Chrome, `document.createElement(tag)` must not throw and must return an element with `attributes.length === 0`; connect, disconnect and reconnect it and assert the inner markup is not duplicated; count `document` listeners through `getEventListeners(document)` (DevTools protocol) before connect and after disconnect.
- *Judgement:* What does this element attach to anything outside itself, and where is it detached?

**Sources:** as linked.

## Attributes, properties and reflection

**What good looks like**
- [moderate] Every primitive setting (variant, size, a boolean) is both an attribute and a property, and they agree.
- [strong] Rich data (an array, an object) is a property only.
- [strong] A boolean is true when the attribute is present and false when it is absent, and defaults to false (HTML).
- [strong] A property set before the element was defined is not lost.

**How**
- [moderate] **Both ways for primitives.** web.dev: "Always accept primitive data (strings, numbers, booleans) as either attributes or properties", "Aim to keep primitive data attributes and properties in sync", "Aim to only accept rich data (objects, arrays) as properties", "Do not reflect rich data properties to attributes" ([web.dev: custom element best practices](https://web.dev/articles/custom-elements-best-practices)).
- [required] **The attribute is the source of truth for anything CSS keys on.** A variant axis is an attribute because the stylesheet selects on it (code-standard rule 9), so the getter reads the attribute and the setter writes it; `attributeChangedCallback` then does the side effects. This is web.dev's pattern for avoiding re-entrant loops ([web.dev](https://web.dev/articles/custom-elements-best-practices)).
  ```js
  static observedAttributes = ['appearance'];
  get appearance() { return this.getAttribute('appearance') ?? 'primary'; }
  set appearance(v) { this.setAttribute('appearance', v); }
  ```
- [strong] **Booleans.** Present means true: `disabled="false"` is still true ([open-wc: attributes and properties](https://open-wc.org/guides/knowledge/attributes-and-properties/)). Lit: "For a boolean property to be configurable from an attribute, it must default to false" ([Lit: boolean attributes](https://lit.dev/docs/components/properties/#boolean-attributes)); Web Awesome: "Boolean props should *always* default to `false`" ([Web Awesome contributing](https://webawesome.com/docs/resources/contributing)). A default-on option is named for its opposite (`without-icon`, `hide-label`). Use `toggleAttribute(name, force)` to set one (HTML).
- [moderate] **An unknown value reads as the default, and nothing throws.** HTML's own enumerated attributes work this way: when the value matches no keyword, "If attribute has an *invalid value default* state defined, then return that *invalid value default* state" ([HTML: keywords and enumerated attributes](https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#keywords-and-enumerated-attributes)), so `<input type="nonsense">` is a text field. Spectrum Web Components' `sp-button` does the same for `variant`: a value not in `VALID_VARIANTS` sets the variant to `accent` ([Spectrum Web Components `Button.ts`](https://github.com/adobe/spectrum-web-components/blob/main/1st-gen/packages/button/src/Button.ts)). The two differ on the attribute: HTML leaves it as the author wrote it, while `sp-button` writes `accent` back to it.
  ```js
  get variant() { const v = this.getAttribute('variant'); return ['accent', 'primary', 'secondary', 'negative'].includes(v) ? v : 'accent'; }
  ```
- [moderate] **React 19 sets a property only if the class already has it.** By default React passes JSX values to a custom element as attributes, serialising non-strings (`[1,2,3]` arrives as `"1,2,3"`), and sets a property instead "if the property name shows up on the class during construction"; events bind with an `on` prefix and the event's exact case and dashes, `onsay-hi` for `say-hi` ([React: custom HTML elements](https://react.dev/reference/react-dom/components#custom-html-elements)). Custom Elements Everywhere scores React 19 at 100% and describes the same "runtime heuristic" ([Custom Elements Everywhere](https://custom-elements-everywhere.com/)). So an element rendered by React before its definition loads gets strings for its rich-data properties; define first, or upgrade lazy properties (below).
- [required] **`observedAttributes` lists only what the element reacts to** ([MDN: responding to attribute changes](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements#responding_to_attribute_changes)). `attributeChangedCallback` runs once per observed attribute present at upgrade, before `connectedCallback` ([HTML: upgrade an element](https://html.spec.whatwg.org/multipage/custom-elements.html#concept-upgrade-an-element)), so it must not assume the inner nodes exist yet.
- [strong] **Lazy properties.** A framework or script may set `el.items = [...]` before the definition loads; the value then sits on the instance and shadows the class's setter. Capture and re-set it on upgrade: the `_upgradeProperty` pattern "captures the value from the unupgraded instance and deletes the property" ([web.dev](https://web.dev/articles/custom-elements-best-practices)). Lit does it for its declared properties ([Lit: reactive properties](https://lit.dev/docs/components/properties/)).
  ```js
  #upgrade(prop) {
    if (Object.hasOwn(this, prop)) { const v = this[prop]; delete this[prop]; this[prop] = v; }
  }
  connectedCallback() { ['items', 'appearance'].forEach((p) => this.#upgrade(p)); }
  ```
- [moderate] **Never self-apply `class`.** "Do not self-apply classes"; `class` belongs to the author ([web.dev](https://web.dev/articles/custom-elements-best-practices)). State the element owns is an attribute or a custom state (`ElementInternals.states`, styled with `:state()`) ([MDN: custom states](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements#custom_states_and_custom_state_pseudo-class_css_selectors)).

**Cases**
- `el.appearance = 'danger'` changes the property and the button stays primary → the setter does not write the attribute the stylesheet keys on; make the attribute the source of truth.
- A getter treats `open="false"` as false → it breaks HTML's rule and every framework that renders `open="false"` disagrees with the browser's own elements; presence is true.
- A React wrapper sets `el.options` before the module loads and the list renders empty → upgrade the property in `connectedCallback`.
- An element adds `class="is-open"` to itself and the author's `class` binding wipes it on the next render → use an attribute or a custom state.
- `size="larger"` makes the getter return `undefined` and the element renders with no size → map any unknown value to the default size.

**Accessibility**
- [moderate] A boolean that reads "false" as false and an ARIA state that reads the string do not agree; one source of truth keeps `aria-expanded` and the visual state together (4.1.2 Name, Role, Value).

**Check**
- *Script:* in Chrome, for each primitive property: set the property and read the attribute, set the attribute and read the property, and assert they agree (Gold Standard *Member Stability*: [wiki](https://github.com/webcomponents/gold-standard/wiki/Member-Stability)); set each boolean attribute to `"false"` and assert the property is `true`; set each enumerated attribute to an unknown value and assert the property reads the default and nothing is thrown; create the element before its module loads, set every property, load the module and assert the values took effect. Static scan: every boolean property's default is `false`.
- *Judgement:* Which properties are rich data, and are any of them reflected?

**Sources:** as linked. web.dev says keep primitives in sync both ways; open-wc says reflect attribute to property but "avoid reflecting from properties to attributes" for performance ([open-wc](https://open-wc.org/guides/knowledge/attributes-and-properties/)); Lit says reflect "sparingly" ([Lit](https://lit.dev/docs/components/properties/#best-practices-when-reflecting-attributes)); FAST reflects by default ([FAST `AttributeMode`](https://fast.design/docs/3.x/api/fast-element.attributemode/)). web.dev's two-way sync holds for the attributes CSS selects on, because code-standard rule 9 makes the attribute the styling hook and a property that does not reach it styles nothing. Values that change often (a slider's live value, a scroll position) and rich data are properties only.

## Light DOM or shadow DOM

**What good looks like**
- [weak] The choice is made per element, for a reason the element states.
- [required] In light DOM, the library's layered stylesheet reaches every part and the author's children stay where they wrote them ([CSS Scoping](https://www.w3.org/TR/css-scoping-1/#shadow-dom): only a shadow tree is encapsulated).
- [moderate] In shadow DOM, the styling interface is custom properties (and `::part` where needed), named and documented.

**How**
- [required] A component renders into light DOM, so code-standard rules 4 and 38 hold for it; the reasons are in [javascript.md](javascript.md#web-components-when-they-earn-them).
- [required] **What light DOM keeps.** A `<label for>` and `aria-labelledby` reach a control in light DOM; they cannot reach into a shadow root, and the platform fix (Reference Target) is approved to ship in Chromium (Chrome 151), not in Firefox or Safari ([Chromium: Intent to Ship Reference Target](https://groups.google.com/a/chromium.org/g/blink-dev/c/eBx3sXIfJnw)). A native `<form>` sees a light-DOM `<input>`; it does not see one inside a shadow root ([Shoelace: form controls](https://shoelace.style/getting-started/form-controls)). A native `change` event leaves a light-DOM wrapper by itself; inside a shadow root it stops at the root, because the spec fires `change` with bubbles but not composed, unlike `input` ([HTML: the input element](https://html.spec.whatwg.org/multipage/input.html), [MDN `composed`](https://developer.mozilla.org/en-US/docs/Web/API/Event/composed)).
- [strong] **What shadow DOM buys.** Style encapsulation, native `<slot>` projection, `delegatesFocus`, and children the element creates kept private ([web.dev](https://web.dev/articles/custom-elements-best-practices)). Choose it when the element is dropped into pages whose CSS the library does not control.
- [required] **Either way:** set `display` on the host, and keep `hidden` working (code-standard rule 17); in shadow DOM that is `:host([hidden]) { display: none }` ([web.dev](https://web.dev/articles/custom-elements-best-practices)).

**Cases**
- A text field in shadow DOM and a `<label for="email">` on the page → the label points at nothing; move the input to light DOM, or label it from inside.
- A component sets `display: flex` on its host and a page writes `<ds-card hidden>` → it stays visible (code-standard rule 17).

**Accessibility**
- [required] 1.3.1 Info and Relationships and 4.1.2: a label and its control must be related in the accessibility tree, which a shadow boundary breaks today.

**Check**
- *Script:* static scan: `attachShadow` appears only in elements whose source carries a comment naming why; in Chrome, set `hidden` on every element and assert `getComputedStyle(el).display === 'none'`; for each wrapped control, assert its accessible name through the accessibility tree (Puppeteer `page.accessibility.snapshot()`).
- *Judgement:* What would this element lose if its parts were styled by the page?

**Sources:** as linked. web.dev ("Create a shadow root to encapsulate styles", [web.dev: custom element best practices](https://web.dev/articles/custom-elements-best-practices)), Lit, Spectrum ("The shadow DOM is the heart of a web component", [Spectrum: adding a component](https://opensource.adobe.com/spectrum-web-components/guides/adding-component/)), Web Awesome, FAST and Carbon all default to shadow DOM. GitHub's Catalyst renders server HTML and enhances it, using shadow DOM only from a server-sent `template[data-shadowroot]`, and calls client rendering of what the server could render "an anti-pattern" ([Catalyst: rendering](https://github.github.io/catalyst/guide/rendering/)). The libraries that chose shadow DOM then needed form participation through `ElementInternals` or the `formdata` event, re-dispatched `change`, and cross-root ARIA workarounds. Light DOM follows Catalyst and code-standard rules 4 and 38, because a generated component is styled by the library's own stylesheet and wraps a real control that must stay labellable and submittable.

## Styling from inside a shadow root: `:host`, `:state()` and the published styling API

For an element that does choose shadow DOM, how its own rules meet the page's, and what it publishes so the page can style it. Light DOM, this page's default, has none of this: its rules sit in the library's layers like any other (code-standard rule 4).

**What good looks like**
- [strong] **Each element publishes its styling API by name: its custom properties, its parts and its custom states.** Material Web documents its `--md-*` component tokens for callers ([Material Web theming](https://github.com/material-components/material-web/blob/main/docs/theming/README.md)); Web Awesome lists "CSS parts, custom properties, and custom states" in each component's API docs ([Web Awesome customizing](https://github.com/shoelace-style/webawesome/blob/next/packages/webawesome/docs/docs/customizing.md)); Spectrum CSS points callers to the "Custom Property API" section of each component ([Spectrum CSS README](https://github.com/adobe/spectrum-css/blob/main/README.md)). Anything not on the list is internal and may change.

**How**
- [required] **The page always wins over `:host`.** Between declarations from different encapsulation contexts, "for normal rules the declaration from the outer context wins, and for important rules the declaration from the inner context wins", and the cascade compares context before layers and specificity ([CSS Cascade 5, context](https://www.w3.org/TR/css-cascade-5/#cascade-context)). So a `:host` rule is a default: any page rule on the element beats it, however light, and only `!important` inside the shadow root holds against the page.
- [required] **`:host()` weighs its argument and itself.** "The specificity of `:host()` is both the specificity of the pseudo-class and the specificity of its argument" ([MDN `:host()`](https://developer.mozilla.org/en-US/docs/Web/CSS/:host_function); the spec: "The specificity of :host() is that of a pseudo-class, plus the specificity of its argument", [CSS Shadow: `:host`](https://drafts.csswg.org/css-shadow-1/#host-selector)), so `:host([variant="brand"])` is (0,2,0) inside the shadow root; weight there only orders the element's own rules, never against the page.
- [required] **`:state()` is set from script only.** A custom state is added to the element's `CustomStateSet` through `ElementInternals.states` and selected with `:state(checked)` from outside ([MDN `:state()`](https://developer.mozilla.org/en-US/docs/Web/CSS/:state)); markup cannot set it, so a server-rendered element has no state until it upgrades. Supported in Chrome 125, Firefox 126 and Safari 17.4 (MDN `:state()`, browser compatibility); below the floor, an attribute does the same job (code-standard rule 68). Web Awesome documents `wa-checkbox:state(checked)` (Web Awesome customizing, as linked).
- [moderate] **The list is generated, not written.** The Custom Elements Manifest records `@cssprop`, `@csspart` and `@cssState` ([Typings and the Custom Elements Manifest](#typings-and-the-custom-elements-manifest)), and Shoelace and Material Web point their `package.json` `customElements` field at it ([Shoelace `package.json`](https://github.com/shoelace-style/shoelace/blob/next/package.json), [Material Web `package.json`](https://github.com/material-components/material-web/blob/main/package.json)), so the docs and editors read one file.
- [moderate] **A part or property renamed is a breaking change.** Web Awesome renamed `::part(base)` to a part named after the component and keeps the old name "until the next major version" (Web Awesome customizing, as linked); Primer counts a change in a component's use of a CSS custom property as "potentially major" ([Primer versioning](https://github.com/primer/react/blob/main/contributor-docs/versioning.md)). How a library deprecates is [generated-code.md](generated-code.md#deprecation-and-semver-of-generated-output).

**Cases**
- A `:host([variant="brand"]) .button:hover` rule at (0,4,0) loses to a page's `ds-button { background: red }` → expected: the outer context wins; publish a custom property for what the page should change and leave the rest to it.
- A page styles `::part(base)` and the next release renames the part → keep the old name working, marked deprecated, until the next major.
- `:state(open)` styles a disclosure that is server-rendered open → it shows closed until the script runs; reflect the state to an attribute too, or render it in light DOM.

**Accessibility**
- [required] A custom state is a styling hook, not an accessibility state: what assistive technology reads still comes from the role and its ARIA state on the element or through `ElementInternals` (WCAG 4.1.2; code-standard rule 9).

**Check**
- *Script:* every `:state(x)` in a sheet has a `states.add('x')` in the element's source; the manifest's custom properties, parts and states equal what the element's sheet reads and its template exposes.
- *Judgement:* Is there anything a page needs to restyle that is not on the published list?

**Sources:** as linked. The cascade order is the spec's; the published list is what Material Web, Web Awesome and Spectrum CSS each document. Carbon's web components were not read for this.

## Rendering once, updating in place

**What good looks like**
- [moderate] The element builds its inner markup once, on first connection.
- [strong] An attribute change updates the one node or attribute it affects; nothing else is replaced.
- [strong] Focus, text selection, an open state and the author's children all survive any attribute change.
- [strong] No value from an attribute or property is ever parsed as HTML ([javascript: escaping and templating safely](javascript.md#escaping-and-templating-safely)).

**How**
- [required] **Why not `this.innerHTML = \`…${this.label}…\``.** Two faults in one line. A value interpolated into a string is parsed as markup, so `label='<img src=x onerror=…>'` runs script; the sink and its fix are [javascript: escaping and templating safely](javascript.md#escaping-and-templating-safely). And assigning `innerHTML` destroys every descendant and makes new ones: the focused button is gone, so focus drops to `body`; a selection in an input is gone; and the children the author wrote inside the element are deleted ([MDN `innerHTML`](https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML)). Restoring focus afterwards (code-standard rule 14) is the repair for a region swap; inside a component the fix is not to swap.
- [moderate] **Render once.** On first `connectedCallback`, clone a `<template>` (or adopt the server's markup), keep references to the nodes that change, and leave a flag so a reconnect does not rebuild.
- [moderate] **Update in place.** `attributeChangedCallback` maps each attribute to one write: `this.#label.textContent = v`, `this.#button.toggleAttribute('disabled', v !== null)`, `this.#icon.dataset.icon = v`. If the nodes do not exist yet (the callback runs before connection at upgrade), store the value and apply it at render.
  ```js
  attributeChangedCallback(name, _old, value) {
    if (!this.#rendered) return;            // render() reads attributes itself
    if (name === 'label') this.#label.textContent = value ?? '';
  }
  ```
- [moderate] **This is what the libraries do.** Lit: "Lit parses and creates static HTML once, and then only updates changed values in expressions after that" ([Lit: rendering](https://lit.dev/docs/components/rendering/)); FAST binds template expressions to nodes the same way. A generated element without a library writes the same thing by hand: one update function per attribute.
- [weak] **Conditional parts.** Hide a part with `hidden` rather than removing and re-creating it; Web Awesome never conditionally renders a `<slot>`, so `slotchange` still fires ([Web Awesome contributing](https://webawesome.com/docs/resources/contributing)).
- [required] **Custom elements in an HTML string are never self-closed.** `<ds-icon />` parses as an open tag in HTML and swallows what follows; write `<ds-icon></ds-icon>` ([HTML: non-void element start tag with trailing solidus](https://html.spec.whatwg.org/multipage/parsing.html#parse-error-non-void-html-element-start-tag-with-trailing-solidus): the slash is ignored and the tag stays open).

**Cases**
- A size change re-renders the element while the inner button has focus → focus drops to `body`; update the `data-size` attribute on the existing node.
- `<ds-card><p>Body</p></ds-card>` and the card's first render sets `innerHTML` → the paragraph is deleted; render around the existing children, or keep them in a light-DOM slot point (next section).
- An icon name from a CMS lands in `innerHTML` → set `dataset.icon` on the node; no escaping is needed.

**Accessibility**
- [required] 2.4.3 Focus Order and 2.4.7 Focus Visible: a re-created control loses focus without the reader acting. 4.1.2: a screen reader re-reads a replaced subtree as new content.

**Check**
- *Script:* static scan: no `innerHTML`, `outerHTML` or `insertAdjacentHTML` with a template literal that interpolates, anywhere in an element class; no self-closing custom tag in a markup string. In Chrome: render, focus the inner control, change every observed attribute in turn and assert `document.activeElement` is unchanged and the inner control is the same node (`===` a reference taken before); set each string attribute to `<img src=x onerror="window.__xss=1">` and assert `window.__xss` is undefined and no `img` was created.
- *Judgement:* Which attribute change, if any, needs a structural change, and could `hidden` do it instead?

**Sources:** as linked.

## Children and slots

**What good looks like**
- [moderate] The author's children appear without any extra attribute, method or style (Gold Standard *Children Visible*).
- [moderate] The element works whatever its parent and whatever children it is given, and reacts when they change.
- [moderate] In light DOM, the element never moves or deletes a child it did not create.

**How**
- [required] **In the template language,** content is code-standard rule 13's slot; the custom element then receives finished markup and has nothing to place.
- [required] **A native `<slot>` works only inside a shadow root.** In light DOM, `<slot>` is an ordinary unknown element and assigns nothing ([MDN: using templates and slots](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_templates_and_slots)). A light-DOM element that must add its own parts around the author's content builds them around the existing children, or the server renders the whole structure and the element only enhances it, as Catalyst does ([Catalyst: rendering](https://github.github.io/catalyst/guide/rendering/)). Never invent placeholder tags such as `<slot-label>` in light DOM; they render as inline boxes and carry nothing.
- [required] **Children may arrive late.** When the parser upgrades an element whose definition is already loaded, `connectedCallback` can run before its children are parsed: "at that point its children have not been added yet" ([MDN: customised built-in example](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements#customized_built-in_elements)). Load definitions with `type="module"` (deferred), or observe children with a `MutationObserver` (light DOM) or `slotchange` (shadow DOM, [MDN `slotchange`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLSlotElement/slotchange_event)).
- [required] **Shadow DOM: named slots, one default slot, and fallback content.** "A *named slot* is a `<slot>` element with a `name` attribute"; children without a `slot` attribute go to "the first unnamed `<slot>` element, which is referred to as the *default slot*", and "Slot names should be unique per shadow root". A slot "can also contain default content, which is displayed if the slot is not assigned other content" ([MDN `<slot>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/slot)), so a fallback label or icon lives inside the slot, not in script.
- [required] **`::slotted()` styles elements only, and only as a default.** It "won't select a text node placed into a slot; it only targets actual elements" ([MDN `::slotted()`](https://developer.mozilla.org/en-US/docs/Web/CSS/::slotted)), and "The specificity of ::slotted() is that of a pseudo-element, plus the specificity of its argument" ([CSS Shadow 1](https://drafts.csswg.org/css-shadow-1/#slotted-pseudo)). The slotted child belongs to the page, so a normal page rule on it beats a normal `::slotted()` rule whatever its specificity, and only an `!important` `::slotted()` declaration holds against the page ([Styling from inside a shadow root](#styling-from-inside-a-shadow-root-host-state-and-the-published-styling-api)).
- [weak] **Content changes.** The Gold Standard asks the element to respond to "runtime changes in its content" ([Gold Standard: Content Changes](https://github.com/webcomponents/gold-standard/wiki/Content-Changes)).

**Cases**
- A tabs element reads its panels in `connectedCallback` and finds none on a page that inlines the script → the children were not parsed yet; defer the module or observe.
- A list element sorts its children into a new order → Carbon: "the primary means for user to determine order in list item is ordering them in DOM" ([Carbon coding conventions](https://raw.githubusercontent.com/carbon-design-system/carbon-custom-elements/HEAD/src/coding-conventions.md)); leave the order to the author.
- A card's shadow sheet sets `::slotted(p) { margin: 0 }` and the page's reset gives every `p` a margin → the page wins, as the cascade says; publish a custom property or a part for the spacing instead.
- Two `<slot name="icon">` in one shadow root → every `slot="icon"` child renders in the first; one slot per name.

**Accessibility**
- [required] 1.3.2 Meaningful Sequence: the reading order is the DOM order, so an element that moves children visually but not in the DOM, or the reverse, misleads a screen reader.

**Check**
- *Script:* in Chrome, mount each element with arbitrary children (text, a link, a nested component) and assert every child is still a descendant after upgrade and after each attribute change; static scan for unknown `<slot-*>` tags in light-DOM markup.
- *Judgement:* Does the element own its markup, or does the server? Only one of them should.

**Sources:** as linked.

## Wrapping a native control, or being one

Where HTML has the control: code-standard rule 8.

**What good looks like**
- [strong] Where HTML has no element for the behaviour, the host takes the role, its states and its keyboard model, and defaults them through `ElementInternals` so the author can still override them.
- [moderate] A host that is itself a form value participates in the form through `ElementInternals`, not hidden inputs.

**How**
- [required] **Wrap first** (code-standard rule 8). A light-DOM `<ds-button><button>…</button></ds-button>` gets focus, Enter and Space, `disabled`, form submission and its accessible name from the browser; no `role`, no `tabindex`, no key handler on the host.
- [strong] **Host semantics, only for a widget HTML lacks** (a tablist, a listbox with custom options). Default the role and states through `ElementInternals` (`this.#internals.role = 'tablist'`, `ariaSelected`); MDN: these "may be overwritten by author-defined attributes, but ensure that default semantics are retained should the author delete those attributes" ([MDN `ElementInternals`](https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals)). WebKit's reason: setting a `role` attribute yourself "prevents users of this custom element to override ARIA role" ([WebKit: ElementInternals and form-associated custom elements](https://webkit.org/blog/13711/elementinternals-and-form-associated-custom-elements/)). If you must set an attribute, web.dev: "Do not override author-set, global attributes" such as `tabindex` and `role` ([web.dev](https://web.dev/articles/custom-elements-best-practices)). The keyboard model is the APG pattern's ([ARIA APG patterns](https://www.w3.org/WAI/ARIA/apg/patterns/)).
- [required] **Form-associated custom elements.** `static formAssociated = true`, `this.#internals = this.attachInternals()` in the constructor, then `setFormValue()` for the value, `setValidity(flags, message, anchor)` for constraint validation, and the callbacks `formResetCallback`, `formDisabledCallback`, `formStateRestoreCallback` ([MDN `ElementInternals`](https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals), [WebKit](https://webkit.org/blog/13711/elementinternals-and-form-associated-custom-elements/)). The element then gets `:invalid`, `form.elements` membership, `<fieldset disabled>` and form reset like a native control.
- [moderate] **When each fits.** A light-DOM wrapper round a native `<input>`, `<select>` or `<button>` needs no form association: the native control is already in the form. Form association is for a host that is the control, with no native element holding the value (a rating made of stars, a colour well), or for any control in shadow DOM. Shoelace used the `formdata` event because "native `<form>` elements do not recognize form controls located inside a shadow root" ([Shoelace: form controls](https://shoelace.style/getting-started/form-controls)); Web Awesome's form controls extend a form-associated base and "must be tested to work with the standard `<form>` element" ([Web Awesome contributing](https://webawesome.com/docs/resources/contributing)).

**Cases**
- `<ds-checkbox role="checkbox" tabindex="0">` with a click handler → no Space key, no form value, no `disabled`; wrap `<input type="checkbox">`.
- A star rating built from five buttons and a hidden `<input>` → the hidden input is not validated or labelled; make the host form-associated and set its value and validity.
- A host defaults `role="tab"` as an attribute and an author changes it to `role="link"` for navigation tabs → the next render resets it; default through `ElementInternals.role`.

**Accessibility**
- [required] 4.1.2 Name, Role, Value; 2.1.1 Keyboard; 3.3.1 Error Identification for validity a form-associated host reports.
- [required] code-standard rules 8 and 9.

**Check**
- *Script:* in Chrome, for a wrapper: the inner native control is the only focusable descendant and the host has no `tabindex` or `role`; for a form-associated host: put it in a `<form>`, set a value, and assert `new FormData(form)` holds it, `form.reset()` restores the default, and `<fieldset disabled>` disables it (`el.matches(':disabled')`).
- *Judgement:* Which native element was tried, and what did it lack?

**Sources:** as linked.

## Disabled, ARIA states and focus delegation

Disabled is code-standard rule 9's.

**What good looks like**
- [required] ARIA states (`aria-expanded`, `aria-selected`, `aria-pressed`) sit on the element that has the role, and change with the state they describe ([WAI-ARIA 1.2, supported states](https://www.w3.org/TR/wai-aria-1.2/#supportedState); 4.1.2).
- [moderate] Focus lands on the control, once; a wrapper is never its own tab stop.

**How**
- [contested] **Disabled.** For a wrapper, set `disabled` on the inner control; the [html-semantics cases](html-semantics.md#custom-elements) cover the wrapper mistake. For a form-associated host, `formDisabledCallback(disabled)` reports `disabled` from the host or an ancestor `<fieldset>`, and `:disabled` matches the host ([WebKit](https://webkit.org/blog/13711/elementinternals-and-form-associated-custom-elements/)). In a keyboard-navigable set, Web Awesome's rule is that a disabled item "should not receive focus via keyboard, click, or tap" ([Web Awesome contributing](https://webawesome.com/docs/resources/contributing)); the APG allows focusable disabled items in some composites, so follow the pattern in use.
- [required] **`aria-disabled` versus `disabled`** is code-standard rule 9's; with `aria-disabled` the script must block the action.
- [required] **Focus delegation.** In shadow DOM, `attachShadow({ mode: 'open', delegatesFocus: true })` sends `host.focus()` and clicks on non-focusable parts to "the first focusable part inside the host's shadow DOM" and gives the host `:focus` ([MDN `delegatesFocus`](https://developer.mozilla.org/en-US/docs/Web/API/ShadowRoot/delegatesFocus)). MDN warns the first focusable may be the wrong one; check it. In light DOM there is nothing to delegate: the inner control is focusable on its own, and the host takes no `tabindex`.
- [strong] **Roving focus** in a composite (tabs, toolbar, listbox): one `tabindex="0"` in the set, the rest `-1`, arrows move it ([APG: keyboard interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)). Spectrum ships it as a shared controller ([Spectrum: roving tab index](https://opensource.adobe.com/spectrum-web-components/tools/roving-tab-index/)).

**Cases**
- A wrapper with `tabindex="0"` round a `<button>` → two tab stops for one control; remove the host's.
- `aria-expanded` set on the wrapper while the `<button>` toggles the panel → the state is on an element with no role; move it to the button.
- A shadow-DOM dialog with `delegatesFocus` focuses its close button first → put `autofocus` on the field that should take focus, as MDN suggests.

**Accessibility**
- [required] 2.1.1 Keyboard, 2.4.3 Focus Order, 2.4.7 Focus Visible, 4.1.2 Name, Role, Value.

**Check**
- *Script:* `tools/css-lint` already flags `disabled` or a non-ARIA `role` on a custom element (code-standard rule 9). In Chrome, Tab through a story and assert one stop per control and that `document.activeElement` is the native control, never the host; toggle each state and assert the ARIA attribute on the role-bearing element changes with it.
- *Judgement:* Should this disabled item be discoverable (`aria-disabled`) or gone from the tab order (`disabled`)?

**Sources:** as linked.

## Events

**What good looks like**
- [moderate] Native events from the native control reach the page unchanged; the element adds nothing for them.
- [moderate] The element fires its own event only for something it alone knows (a tab selected, a panel opened), named in the library's namespace.
- [moderate] The element never fires an event because the page set one of its properties.

**How**
- [required] **Let native events through.** In light DOM, `click`, `input` and `change` from the inner control bubble through the host to the page with no help. Re-dispatching them doubles them ([HTML, common input element events](https://html.spec.whatwg.org/multipage/input.html#common-input-element-events)).
- [strong] **Its own events.** `this.dispatchEvent(new CustomEvent('ds-tab-select', { bubbles: true, composed: true, detail: { index } }))` ([MDN `CustomEvent()`](https://developer.mozilla.org/en-US/docs/Web/API/CustomEvent/CustomEvent)). Names are lower case and kebab-style: Web Awesome requires a prefix and lower-case kebab names "for compatibility with frameworks that utilize DOM templates" ([Web Awesome contributing](https://webawesome.com/docs/resources/contributing)). `bubbles: true` so delegation works ([javascript: events and delegation](javascript.md#events-and-delegation)); `composed: true` only matters if the event starts inside a shadow root and must leave it ([MDN `composed`](https://developer.mozilla.org/en-US/docs/Web/API/Event/composed)). `detail` holds data, never DOM nodes the page should not touch.
- [weak] **A cancelable event before an action** (`ds-before-close` with `cancelable: true`, act only if `dispatchEvent` returns `true`) lets the page veto; Carbon does this for its modal ([Carbon coding conventions](https://raw.githubusercontent.com/carbon-design-system/carbon-custom-elements/HEAD/src/coding-conventions.md)).
- [moderate] **Not on the host's own changes.** "Do not dispatch events in response to the host setting a property" ([web.dev](https://web.dev/articles/custom-elements-best-practices)); the Gold Standard says change events are raised "when — and only when — properties change in response to internal component activity" ([Gold Standard: Property Change Events](https://github.com/webcomponents/gold-standard/wiki/Property-Change-Events)).
- [weak] Catalyst: talk to parents through events, not by reaching up the tree ([Catalyst anti-patterns](https://github.github.io/catalyst/guide/anti-patterns/)).

**Cases**
- A wrapper listens for `click` on its button and dispatches `ds-click` → the page gets two events for one click; delete the re-dispatch.
- Setting `el.open = true` fires `ds-open` and a framework binding sets `open` in response → a loop; fire only when the user opened it.
- An event named `tabSelect` → an HTML-template framework cannot bind it (attributes are lower-cased); `ds-tab-select`.

**Accessibility**
- [weak] No direct criterion; an event that fires twice or never can leave an announced state out of step (4.1.3 Status Messages).

**Check**
- *Script:* static scan: every `new CustomEvent(` name matches `^ds-[a-z]+(-[a-z]+)*$`, and no element dispatches an event whose name, unprefixed, is a native one; in Chrome, count `click` and `change` events on `document` for one user action and assert one each; set every property and assert no custom event fired.
- *Judgement:* What does this event tell the page that a native event does not?

**Sources:** as linked. Shoelace fired prefixed copies of native events (`sl-input`, `sl-change`) and told authors to "almost always listen for custom events instead" ([Shoelace: usage](https://shoelace.style/getting-started/usage)); its successor Web Awesome dropped them for the native names on the host ([Web Awesome migration checklist](https://webawesome.com/docs/resources/migration-checklist)). The copies existed because the real control sat in shadow DOM, where `change` does not leave the root. Web Awesome's native names, with no copies, follow: in light DOM they already arrive.

## Before definition: `:defined` and progressive enhancement

**What good looks like**
- [moderate] Before the script loads, or if it fails, the server's markup is readable and every native control in it works.
- [contested] Nothing is hidden waiting for a definition.
- [moderate] The upgrade changes behaviour and adds polish; it does not move the layout.

**How**
- [required] `:defined` matches built-in elements and custom elements once defined; `:not(:defined)` matches the rest ([MDN `:defined`](https://developer.mozilla.org/en-US/docs/Web/CSS/:defined)). Its use here, `usable, not hidden`, is [javascript.md](javascript.md#web-components-when-they-earn-them); its principle is [javascript: progressive enhancement](javascript.md#progressive-enhancement).
- [moderate] The Gold Standard's *Children Visible* asks that initial children show "without any attributes, methods, event handlers, or styles required" ([Gold Standard: Children Visible](https://github.com/webcomponents/gold-standard/wiki/Children-Visible)); Catalyst: "make your JavaScript progressively enhanced, where possible", and client rendering "can also impact the CLS Web Vital" ([Catalyst: rendering](https://github.github.io/catalyst/guide/rendering/)).
- [moderate] A wrapped native control is usable before definition by construction: the `<button>` is there. A behaviour-heavy element serves its fallback (all tab panels shown, each with its heading) and the upgrade collapses it.
- [weak] The Gold Standard also asks for a "Static Initial Render": no animated transition on first render ([Gold Standard](https://github.com/webcomponents/gold-standard/wiki)).

**Cases**
- `ds-tabs:not(:defined) { display: none }` and the script fails on one network → the whole section is gone; show the panels in sequence instead.
- The upgraded element is 40px taller than the server's markup → layout shift on load; size the fallback the same.

**Accessibility**
- [moderate] 1.3.1 and 2.1.1 hold before the script runs, because native elements carry them.

**Check**
- *Script:* in Chrome with JavaScript disabled (or the module blocked), load each story and assert no element is `display: none` or `visibility: hidden` that is visible after upgrade, and every native control can be focused; measure layout shift across the upgrade with a `PerformanceObserver` for `layout-shift`. Static scan: no `:not(:defined)` rule sets `display: none`, `visibility: hidden` or `opacity: 0`.
- *Judgement:* What does a reader get if the script never arrives?

**Sources:** as linked. MDN's `:defined` example greys out the undefined element and overlays "Loading..." to avoid "flashes of ugly unstyled elements" ([MDN `:defined`](https://developer.mozilla.org/en-US/docs/Web/CSS/:defined)); Shoelace recommends `:not(:defined) { visibility: hidden }` against a "Flash of Undefined Custom Elements", noting elements "can potentially appear one by one" ([Shoelace: usage](https://shoelace.style/getting-started/usage)). Usable markup is code-standard rule 20: hiding turns a slow or failed script into missing content.

## Server rendering and declarative shadow DOM

**What good looks like**
- [moderate] The server sends the element's full markup; the client enhances it rather than building it.
- [strong] An element with shadow DOM can be server rendered with a declarative shadow root and hydrates it rather than replacing it.

**How**
- [required] **Light DOM:** the server template is the markup (code-standard rule 13); the element finds its parts on connection. This is the simplest server-rendered component there is.
- [required] **Declarative shadow DOM:** "A Declarative Shadow Root is a `<template>` element with a `shadowrootmode` attribute"; in the constructor, "check `ElementInternals.shadowRoot` for any existing shadow root" and only call `attachShadow()` if there is none ([web.dev: declarative shadow DOM](https://web.dev/articles/declarative-shadow-dom)). It is not created by `innerHTML`; use `setHTMLUnsafe()` ([MDN `setHTMLUnsafe()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/setHTMLUnsafe)). `shadowrootdelegatesfocus` is its `delegatesFocus` ([MDN `delegatesFocus`](https://developer.mozilla.org/en-US/docs/Web/API/ShadowRoot/delegatesFocus)).
- [moderate] **Server-safe code.** Lit's server renderer runs the constructor (with its property setters, `willUpdate` and `render`) and not `connectedCallback` ([Lit: authoring for SSR](https://lit.dev/docs/ssr/authoring/)), so a browser-only API in the constructor needs a guard; Web Awesome's guide says `connectedCallback` runs too and guards with `isServer` ([Web Awesome contributing: SSR](https://webawesome.com/docs/resources/contributing)). Keeping the constructor empty (above) keeps it server-safe either way.

**Cases**
- A server sends `<ds-dialog>` empty and the client fills it → nothing to read without JavaScript and a shift on load; render it on the server.
- A component calls `attachShadow` unconditionally on a server-rendered element → it throws, because the declarative root is already attached; reuse it.

**Accessibility**

Server markup before any script is code-standard rule 1's.

**Check**
- *Script:* in Chrome, load the server HTML with scripts blocked and assert the element's text is present; for shadow-DOM elements, load with a declarative root and assert `attachShadow` was not called twice (no error in the console, Gold Standard *Clean Console*).
- *Judgement:* Which parts of this element exist only because a script made them?

**Sources:** as linked.

## Typings and the Custom Elements Manifest

**What good looks like**
- [weak] `document.querySelector('ds-tabs')` is typed as the element's class.
- [moderate] One machine-readable file lists every element's attributes, properties, events, slots, parts and custom properties, and the docs, the IDE and the stories read it.

**How**
- [weak] **Tag map.** Lit: "We recommend adding an `HTMLElementTagNameMap` entry for all elements authored in TypeScript" ([Lit: defining a component](https://lit.dev/docs/components/defining/)):
  ```ts
  declare global { interface HTMLElementTagNameMap { 'ds-tabs': DsTabsElement } }
  ```
  For JavaScript sources, ship the same in a `.d.ts`.
- [moderate] **Custom Elements Manifest.** `custom-elements.json`, "a file format that describes custom elements", generated by `cem analyze`; it infers fields, attributes and dispatched events, and takes JSDoc for the rest: `@attr`, `@fires`, `@slot`, `@csspart`, `@cssprop`, `@cssState` ([CEM analyzer](https://custom-elements-manifest.open-wc.org/analyzer/getting-started/)). Spectrum builds its API tables from the source the same way ([Spectrum: adding a component](https://opensource.adobe.com/spectrum-web-components/guides/adding-component/)).
- [required] **For a generated library,** the contract already knows every attribute and event, so the generator writes the manifest and the tag map from it, rather than analysing its own output (code-standard rule 36: one source); how generated files are marked and kept fresh is [generated-code.md](generated-code.md).
- [moderate] Hide internals: Gold Standard *Hide Internal Members* ([wiki](https://github.com/webcomponents/gold-standard/wiki/Hide-Internal-Members)); use `#private` fields, which the manifest leaves out.

**Cases**
- `querySelector('ds-tabs').selectedIndex` is a type error → add the tag map entry.
- The docs list an attribute the element no longer reads → the docs were hand-written; generate them from the manifest.

**Accessibility**
- [weak] None directly; a documented `aria-*` contract (which attribute the author may set) belongs in the manifest's descriptions.

**Check**
- *Script:* static scan: every defined tag has a `HTMLElementTagNameMap` entry and a manifest entry; for each element, the manifest's attributes equal `observedAttributes` (read in Chrome from the class) and its events equal the `CustomEvent` names in the source.
- *Judgement:* Is anything public that only the element should use?

**Sources:** as linked.

## Stories for web components

**What good looks like**
- [weak] One story per variant and state the contract names, rendering the element as an author would write it.
- [moderate] Story arguments become attributes for primitives and properties for rich data, through a template that escapes them.
- [moderate] Controls come from the manifest, not from a hand-kept list.

**How**
- [moderate] **CSF3 with lit-html.** A story is an object with `args` and, for web components, a `render` that returns a lit-html template; CSF3 also gives a default render from the meta's `component` ([Storybook: writing stories](https://storybook.js.org/docs/writing-stories?renderer=web-components), [Storybook: CSF](https://storybook.js.org/docs/api/csf?renderer=web-components)).
  ```js
  import { html } from 'lit';
  export default { component: 'ds-button', args: { appearance: 'primary', label: 'Save' } };
  export const Primary = {
    render: ({ appearance, label, disabled }) =>
      html`<ds-button appearance=${appearance}><button ?disabled=${disabled}>${label}</button></ds-button>`,
  };
  ```
- [moderate] **Why lit-html and not a string.** Lit parses the template before any value is interpolated, so a value is text or an attribute value, never markup; `?attr=` adds or removes a boolean and `.prop=` sets a property ([Lit: expressions](https://lit.dev/docs/templates/expressions/)). A story that builds `\`<ds-button appearance="${args.appearance}">\`` has the same fault as the element that does it. Without lit-html, build the node with `document.createElement` and `setAttribute`.
- [moderate] **Controls from the manifest.** Storybook infers web-component `argTypes` from `custom-elements.json` ([Storybook: ArgTypes](https://storybook.js.org/docs/api/arg-types?renderer=web-components)), through `setCustomElementsManifest` in `.storybook/preview`.
- [weak] **Story ids are parity's input.** The parity loop maps each variant and layer to a story and selector; see the `design-code-parity` skill.

**Cases**
- A story's `label` control set to `<b>bold</b>` renders bold → the story concatenates a string; use lit-html.
- A boolean control turned off renders `disabled="false"` → still disabled; bind with `?disabled=`.

**Accessibility**
- [weak] A story with the real native control inside is what an accessibility scan (axe in the test runner) can judge; a story of a bare host cannot.

**Check**
- *Script:* static scan: no story `render` returns a template literal that is not tagged with `html`; set every string arg to `<img src=x onerror="window.__xss=1">` in the test runner and assert nothing ran; every manifest attribute has a story arg.
- *Judgement:* Does every story render the element the way a page author would write it?

**Sources:** as linked.
