# React components

How a design-system component is written in React 19 and TypeScript so that it behaves like the element it stands for: props named for meaning, the native props passed through, `ref` as a prop, events, children and slots, controlled and uncontrolled state, the rules of React and their lint, the native element first and the ARIA a system adds, polymorphism, styling hooks and stylesheets, server components, TypeScript strictness, stories in CSF3 and tests. It is how to apply code-standard rule 8 (the native element carries the behaviour), code-standard rule 9 (a variant axis is an attribute, a state a pseudo-class, disabled the control's own), code-standard rule 13 (slots, not render props), code-standard rule 36 (one implementation) and code-standard rules 43 and 47 (client boundaries) to React. Where the server and client split goes is [javascript: client and server boundaries, and islands](javascript.md#client-and-server-boundaries-and-islands); names, ARIA and live regions are [accessibility.md](accessibility.md)'s; levels of test and axe's limits are [testing.md](testing.md)'s.

**Implements:** the React build of [actions](../ui/patterns/actions.md) and [forms](../ui/patterns/forms.md) controls, and of any component the contract generates.

## Props named for meaning

**What good looks like**
- [strong] Each prop says what it means to the reader of the call site (`appearance="danger"`, `size="sm"`), never how it is drawn (`red`, `bigPadding`).
- [required] No prop reuses an HTML or ARIA attribute's name; the look axis is `appearance` (code-standard rules 9 and 10), in Figma `Appearance` (figma-standard rule 1).
- [moderate] A choice of a few values is a string union; a yes-or-no is a boolean that defaults to `false`; every optional prop has a default in the signature.

**How**
- [strong] **One name per meaning across the library.** Shipped systems differ on the word but each uses one: Primer `variant` (`default`, `primary`, `danger`, `invisible`, `link`) ([Primer Button](https://primer.style/product/components/button/)), Fluent `appearance` ([Fluent Button types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/Button/Button.types.ts)), Atlassian `appearance` ([Atlassian Button](https://atlassian.design/components/button/code)), Carbon `kind` ([Carbon Button source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Button/Button.tsx)). Take the word from the design contract and keep it.
- [required] **Never shadow a native attribute.** A component's props are spread onto a native element (see the next section), so a prop named `role`, `type`, `size`, `title`, `hidden` or `disabled` that means something else either reaches the DOM or blocks the real one. Atlassian's Button drops `style`, `disabled` and `role` from its native props for this reason and adds `isDisabled` instead ([Atlassian Button](https://atlassian.design/components/button/code)). code-standard rule 9 renames a colliding axis.
- [contested] **Booleans.** Name them as the state that is true (`loading`, `selected`, `fullWidth`), default `false`, so `<Button loading>` reads as English and an absent prop is the common case. React Aria and Atlassian prefix with `is` (`isDisabled`, `isPending`, `isLoading`) ([React Aria Button](https://react-aria.adobe.com/Button)); Primer, Fluent and MUI do not. Where the native attribute exists (`disabled`, `required`, `checked`), use the native name and pass it through: that is code-standard rule 9's `disabled is the control's own`.
- [moderate] **Enums as string unions.** `appearance?: 'primary' | 'secondary' | 'danger'`. The TypeScript handbook: literal unions express "functions that only accept a certain set of known values" ([Everyday types, literal types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-types)), and "you may not need an enum when an object with `as const` could suffice" ([Enums, objects vs enums](https://www.typescriptlang.org/docs/handbook/enums.html#objects-vs-enums)). A union needs no import at the call site and reads the same in a story's args.
- [weak] **Defaults in the destructuring**, `{ appearance = 'primary', size = 'md' }`, matching the contract's defaults, so the type, the docs table and the render agree.
- [weak] **Two booleans that cannot both be true are one union.** `primary` and `danger` as booleans allow `<Button primary danger>`; `appearance` cannot.

**Cases**
- The contract has an axis `Appearance` with values Primary, Secondary → `appearance: 'primary' | 'secondary'` (code-standard rule 9).
- A prop `size` on a text field means the drawn height, and `<input size>` already means a width in characters → name it for the contract's meaning (`density`, or `size` kept off the native element) and never spread it onto the `input`.
- `color="#d00"` on a button → an `appearance` or `tone` from the contract; a raw colour is a token's job.
- `isPrimary`, `isSecondary`, `isDanger` → one `appearance` union.

**Accessibility**
- [required] A prop that shadows `role`, `disabled` or an `aria-*` name can remove what assistive technology reads; keeping native names native keeps 4.1.2 Name, Role, Value intact.
- [required] code-standard rule 9, code-standard rule 10 (no presentational attribute name).

**Check**
- *Script:* a static scan of each `*Props` type for keys in the HTML and ARIA attribute set that are not passed straight to the native element; `tsc --strict` fails a value outside a union.
- *Judgement:* Could a reader guess every prop's effect from its name at the call site?

**Sources:** Primer, Fluent, Atlassian, Carbon, React Aria and the TypeScript handbook as linked. They disagree on the `is` prefix for booleans; this page uses the native name where one exists (code-standard rule 9) and, with Primer, Fluent and MUI, an unprefixed state word otherwise, so a prop and the attribute it becomes share a name.

## The native props, passed through

**What good looks like**
- [strong] The component accepts every prop its root element accepts, and passes the ones it does not use to that element.
- [moderate] `className` and `style` from the caller are merged with the component's own, never replaced.
- [strong] `ref` reaches the native element, as a plain prop.

**How**
- [moderate] **Type from the element.** `type ButtonProps = ComponentPropsWithRef<'button'> & { appearance?: … }`. `@types/react` says of `ComponentProps` that `ComponentPropsWithRef` or `ComponentPropsWithoutRef` is "usually better", "as they let you be explicit about whether or not to include the `ref` prop" ([@types/react](https://raw.githubusercontent.com/DefinitelyTyped/DefinitelyTyped/master/types/react/index.d.ts)). In React 19 the ref is a prop, so take the `WithRef` form; `WithoutRef` is the forwardRef-era type. Use `Omit<…, 'x'>` for any native prop the component replaces.
- [weak] **Spread the rest last but merge.** Destructure what the component reads, spread the rest on the root, and put the merged values after the spread so they cannot be lost:
  ```tsx
  export function Button({ appearance = 'primary', className, type = 'button', ref, ...rest }: ButtonProps) {
    return <button {...rest} ref={ref} type={type} data-appearance={appearance} className={cx('ds-button', className)} />;
  }
  ```
- [strong] **`ref` as a prop.** "Starting in React 19, you can now access `ref` as a prop for function components … New function components will no longer need `forwardRef` … In future versions we will deprecate and remove `forwardRef`" ([React 19, ref as a prop](https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop)); "`forwardRef` will be deprecated in a future release" ([forwardRef](https://react.dev/reference/react/forwardRef)). A ref callback may return a cleanup, and "returning anything else from a `ref` callback will now be rejected by TypeScript" ([React 19, cleanup functions for refs](https://react.dev/blog/2024/12/05/react-19#cleanup-functions-for-refs)).
- [moderate] **The peer range decides `ref` or `forwardRef`.** `ref` as a prop is React 19's ([React 19, ref as a prop](https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop)); on React 18 a function component does not receive it, so a library that declares `react` 18 in its `peerDependencies` and reads `ref` from props hands a React 18 caller a ref that stays `null`, with no type error. Every system opened still ships `forwardRef` because it supports 18: Radix Checkbox, Primer `ButtonBase`, Base UI Button and React Aria Button ([Radix Checkbox](https://github.com/radix-ui/primitives/blob/main/packages/react/checkbox/src/checkbox.tsx), [Primer `ButtonBase`](https://github.com/primer/react/blob/main/packages/react/src/Button/ButtonBase.tsx), [Base UI Button](https://github.com/mui/base-ui/blob/master/packages/react/src/button/Button.tsx), [React Aria Button](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Button.tsx)), and Radix's Slot reads the child's ref both ways ([Radix Slot](https://github.com/radix-ui/primitives/blob/main/packages/react/slot/src/slot.tsx)). Take `ref` as a prop only with `react` `>=19` in the peer range; otherwise keep `forwardRef`.
- [weak] **The spread order is a choice no source makes.** Neither react.dev's common props page ([Common components](https://react.dev/reference/react-dom/components/common)) nor eslint-plugin-react names an order: `react/jsx-props-no-spreading` forbids spreading altogether and `react/jsx-props-no-spread-multi` catches only the same object spread twice ([eslint-plugin-react rules](https://github.com/jsx-eslint/eslint-plugin-react#list-of-supported-rules)). Props written after the spread win: the merged `className` and `style` go after it so the caller's are kept, and the component's own variant attributes after it too, so a caller cannot replace the axis by a stray `data-*`; anything a caller may override goes before it.
- [required] **`style` is the caller's, not the variant's.** React: "We recommend using `style` only for dynamic styles where you don't know the style values ahead of time. In other cases, applying plain CSS classes with `className` is more efficient" ([Common components, style](https://react.dev/reference/react-dom/components/common)). Pass the caller's `style` through; never compute a variant into it (code-standard rule 9).
- [required] **`type="button"` by default** on a `button`: the native default is `submit`, so a design-system button inside a form would submit it ([HTML `button` `type`](https://html.spec.whatwg.org/multipage/form-elements.html#attr-button-type)).

**Cases**
- A Button that takes `onClick` and `children` and nothing else → a caller cannot add `aria-describedby`, `form`, `name` or `data-*`; type from `ComponentPropsWithRef<'button'>` and spread the rest.
- `className={'ds-button'}` after `{...rest}` → the caller's class is dropped; merge them.
- `{...rest}` after `className={cx(…)}` → the caller's `className` replaces the component's; destructure it and merge.
- A new component wrapped in `forwardRef` → take `ref` from the props; keep `forwardRef` only where the library still supports React 18.
- A library reads `ref` from props and its `peerDependencies` say `^18 || ^19` → a React 18 caller's `ref.current` stays `null`; narrow the range to `>=19` or wrap in `forwardRef`.

**Accessibility**
- [required] Passing the rest through is what lets a caller add `aria-describedby`, `aria-controls` or `aria-expanded` to the real control (1.3.1, 4.1.2), and lets a parent move focus with the ref ([accessibility: focus management](accessibility.md#focus-management)).

**Check**
- *Script:* render with `react-dom/server` `renderToString(<Button data-x="1" aria-describedby="h" className="c" style={{ margin: 1 }} />)` and assert all four on the `button` with the component's own class kept; with React Testing Library, pass a `createRef()` and assert `ref.current instanceof HTMLButtonElement`; a static scan for `forwardRef` in a React-19-only library, and for a `ref` read from props in a library whose `peerDependencies` admit React 18.
- *Judgement:* Is there any native attribute a caller would reasonably set that this component swallows?

**Sources:** react.dev and @types/react as linked. Radix's composition guide still forwards a child's ref "using `React.forwardRef`" ([Radix composition](https://www.radix-ui.com/primitives/docs/guides/composition)) and MUI's composition guide the same ([MUI composition](https://mui.com/material-ui/guides/composition/)), because both still support React 18. This page follows react.dev's React 19 form: `ref` as a prop, typed with `ComponentPropsWithRef`.

## Events, passed through

**What good looks like**
- [contested] A component that renders a native element takes that element's events by their native names and types (`onClick`, `onChange`, `onKeyDown`), passed straight to it.
- [weak] It adds an event only for something the element cannot say (`onValueChange` with the parsed value, `onOpenChange`).
- [weak] It never swallows a caller's handler by defining its own of the same name.

**How**
- [required] **Inherit them.** `ComponentPropsWithRef<'button'>` already types `onClick: MouseEventHandler<HTMLButtonElement>`; the spread delivers it. React's TypeScript guide types handlers with `React.ChangeEvent<HTMLInputElement>` and the `*EventHandler` aliases ([Using TypeScript, typing DOM events](https://react.dev/learn/typescript#typing-dom-events)).
- [weak] **Compose when the component also listens.** Call the caller's handler, then do the component's work unless the caller prevented it:
  ```tsx
  onKeyDown={(e) => { props.onKeyDown?.(e); if (!e.defaultPrevented) handle(e); }}
  ```
- [weak] **A value event is named for the value**, `onValueChange(value)` beside the native `onChange(event)`, as Radix does with `onPressedChange` ([Radix Toggle](https://www.radix-ui.com/primitives/docs/components/toggle)).
- [moderate] **Notify the parent in the handler, not an effect.** "Delete the Effect and instead update the state of *both* components within the same event handler" ([You might not need an effect](https://react.dev/learn/you-might-not-need-an-effect)).

**Cases**
- A Button exposes `onPress` and ignores `onClick` → a caller's `onClick` does nothing; pass `onClick` through.
- A generated prop typed `onClick?: () => void` → the caller loses the event; inherit the native type.
- A Checkbox calls `onChange` from a `useEffect` watching `checked` → it fires on mount and after every parent render; call it from the change handler.

**Accessibility**
- [required] A native `button`'s `click` fires for Enter and Space; passing `onClick` to the `button` keeps 2.1.1 Keyboard without a key handler. A handler on a `div` does not.

**Check**
- *Script:* `tsc --strict` on a fixture that passes `onClick={(e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget}`; a Testing Library test that clicks by role and asserts the spy ran, and presses Enter on the focused button and asserts it again.
- *Judgement:* Does every event this component invents carry something the native one does not?

**Sources:** react.dev and Radix as linked. React Aria disagrees: its Button marks `onClick` "Not recommended – use `onPress` instead", because press events unify mouse, touch and keyboard ([React Aria Button](https://react-aria.adobe.com/Button)). That earns its cost in a library that renders non-native elements; for a component whose root is a native `button` the browser already unifies them, so the native events pass through, as react.dev types them.

## Children, label props and slots

**What good looks like**
- [strong] The component's main content is `children`.
- [required] A second region with its own place in the anatomy (an icon before, a description, actions) is a named prop that takes a `ReactNode`: a slot (code-standard rule 13).
- [weak] A plain-string prop is used only where the value is text with a job no markup could do (an accessible name, a placeholder).

**How**
- [required] **`children` for the label.** `<Button>Save</Button>` reads as HTML and accepts markup. Type it `ReactNode`, which React calls "a union of all the possible types that can be passed as children in JSX" ([Using TypeScript, typing children](https://react.dev/learn/typescript#typing-children)).
- [required] **Named slots for the other regions**: `icon`, `description`, `actions`, each `ReactNode`, each rendered in its own part. Fluent v9 makes this its API, `icon?: Slot<'span'>` ([Fluent Button types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/Button/Button.types.ts)); MUI's `slots` and `slotProps` "allow for more granular control over the structure of a component" ([MUI overriding component structure](https://mui.com/material-ui/customization/overriding-component-structure/)). This is code-standard rule 13 in React.
- [moderate] **Not `Children` or `cloneElement`.** React: "Using `Children` is uncommon and can lead to fragile code" ([Children](https://react.dev/reference/react/Children)), and the same of `cloneElement` ([cloneElement](https://react.dev/reference/react/cloneElement)). For a list of items, React's own alternatives are to export a part component (`<Tabs.Tab>`) or take an array of objects as a prop.
- [moderate] **A string prop where text is the point**: `aria-label` on an icon-only button, `label` on a field whose `label` element the component owns and ties with `useId` ([useId](https://react.dev/reference/react/useId)).

**Cases**
- `<Card title="…" body="…" footer="…">` with plain strings → `title` and `footer` as `ReactNode` slots and `children` for the body, so a caller can put a link in the footer.
- A Tabs component that walks `children` with `Children.map` to inject an index → a `Tab` part and context; it survives a caller wrapping tabs in their own component.
- `renderIcon={() => <Icon/>}` → `icon={<Icon/>}` (code-standard rule 13).

**Accessibility**
- [required] `children` text is the button's accessible name from content, the APG's first preference ([accessibility: accessible names](accessibility.md#accessible-names-and-descriptions)).

**Check**
- *Script:* a static scan for `React.Children`, `cloneElement` and props named `render*` in component files; for each slot prop, render it with a `<strong>` and assert the element lands in the slot's part.
- *Judgement:* Is each string prop really text, or a region a caller will one day need to put markup in?

**Sources:** react.dev, Fluent and MUI as linked. React's alternatives include render props ("there is nothing special about it: it is a regular prop which happens to be a function", [Children, alternatives](https://react.dev/reference/react/Children#alternatives)), and React Aria takes functions for `className`, `style` and `children` to style by state ([React Aria styling](https://react-aria.adobe.com/styling)); Carbon takes `renderIcon` as a component type ([Carbon Button source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Button/Button.tsx)). Slots are code-standard rule 13: a slot is markup at the call site, renders on the server, and crosses a client boundary, which a function does not (code-standard rule 43).

## Controlled and uncontrolled state

**What good looks like**
- [strong] A component with a value works both ways: uncontrolled with `defaultValue`, controlled with `value` and a change handler, with the native names.
- [strong] It never switches between the two in its lifetime.
- [moderate] State it can compute from props is computed during render, not stored.

**How**
- [strong] **The definitions.** A component is "controlled" "when the important information in it is driven by props rather than its own local state"; one with local state is "uncontrolled" ([Sharing state, controlled and uncontrolled](https://react.dev/learn/sharing-state-between-components#controlled-and-uncontrolled-components)).
- [moderate] **Native names.** `value`/`defaultValue`/`onChange` for text, `checked`/`defaultChecked` for a checkbox: "To render a *controlled* input, pass the `value` prop to it (or `checked` for checkboxes and radios)" ([input](https://react.dev/reference/react-dom/components/input#controlling-an-input-with-a-state-variable)). For a state with no native name, the Radix triple: `pressed`, `defaultPressed`, `onPressedChange` ([Radix Toggle](https://www.radix-ui.com/primitives/docs/components/toggle)).
- [weak] **Prefer leaving it to the native element.** A text field that renders an `input` and passes `value`, `defaultValue` and `onChange` through holds no state of its own; the `input` is controlled or not by what the caller passes.
- [required] **When the component must hold it** (a disclosure, a toggle with no native control), one hook decides: `const isControlled = value !== undefined`; read `value` when controlled, local state when not; call the change handler in both cases. Write it once and import it (code-standard rule 36).
- [strong] **Never switch.** "An input cannot switch between being controlled or uncontrolled over its lifetime" ([input, caveats](https://react.dev/reference/react-dom/components/input#caveats)); `value={v ?? ''}` keeps it controlled.
- [strong] **Derive, don't sync.** "When something can be calculated from the existing props or state, don't put it in state. Instead, calculate it during rendering"; to reset a component's state, give it a `key` ([You might not need an effect](https://react.dev/learn/you-might-not-need-an-effect)). "Figure out the absolute minimal representation of the state" ([Thinking in React](https://react.dev/learn/thinking-in-react)).

**Cases**
- A TextField copies `value` into `useState` and syncs it in an effect → the field lags a render and loses the caller's edits; pass `value` through to the `input`.
- A Switch takes `checked` but no `onChange` → it is read-only and React warns; take both, or `defaultChecked`.
- Each disclosure component writes its own controlled/uncontrolled logic → one shared hook (code-standard rule 36).

**Accessibility**
- [required] The state the control shows must be the state it exposes (`checked`, `aria-expanded`, `aria-pressed`); a lagging copy can show one and announce the other (4.1.2).

**Check**
- *Script:* render once with `defaultValue`, type, and assert the value changed; render with `value` and no state update, type, and assert it did not and the handler was called; a static scan for `useEffect` whose body only calls `setState` from props.
- *Judgement:* Which state here could be computed instead of stored?

**Sources:** react.dev and Radix as linked; they agree.

## The rules of React, and the lint that checks each

React's own rules are what every component here rests on; most have a lint rule, and the ones without one need a rendered test. Logic outside render belongs in a model, not a component (code-standard rule 29).

**What good looks like**
- [strong] The library runs `eslint-plugin-react-hooks`' `recommended` preset with no rule turned off, and renders every story and test under `<StrictMode>`.

**How**
- [required] **Render is pure.** "Components must be idempotent", "Side effects must run outside of render", and props and state are immutable snapshots: "Never mutate them directly" ([Rules of React](https://react.dev/reference/rules)). Checked by `eslint-plugin-react-hooks`' `purity`, `immutability`, `globals`, `refs` and `set-state-in-render`, all in its `recommended` preset ([eslint-plugin-react-hooks](https://react.dev/reference/eslint-plugin-react-hooks)).
- [required] **Hooks at the top level, components used in JSX.** "Never call component functions directly" ([Rules of React](https://react.dev/reference/rules)); checked by `rules-of-hooks`, and a component defined inside another by `static-components` and `component-hook-factories` ([eslint-plugin-react-hooks](https://react.dev/reference/eslint-plugin-react-hooks)). `exhaustive-deps` checks an effect's dependency list.
- [required] **No state synced from props.** What can be computed during render is computed, not copied into state by an effect ([Controlled and uncontrolled state](#controlled-and-uncontrolled-state)); `set-state-in-effect` flags a `setState` called synchronously in an effect ([set-state-in-effect](https://react.dev/reference/eslint-plugin-react-hooks/lints/set-state-in-effect)).
- [required] **Every effect and ref callback cleans up.** Under `StrictMode` components "re-render an extra time to find bugs caused by impure rendering", "re-run Effects an extra time to find bugs caused by missing Effect cleanup" and "re-run refs callbacks an extra time to find bugs caused by missing ref cleanup", in development only ([StrictMode](https://react.dev/reference/react/StrictMode)). No lint rule finds a missing cleanup; a test under `StrictMode` does.
- [required] **Keys come from the data.** "Keys must not change or that defeats their purpose! Don't generate them while rendering"; an index key "often leads to subtle and confusing bugs" once the list reorders, and `key={Math.random()}` will "lose any user input inside the list items" ([Rendering lists](https://react.dev/learn/rendering-lists)). `react/jsx-key` (in eslint-plugin-react's `recommended`) catches a missing key; `react/no-array-index-key` (not in `recommended`) catches an index ([eslint-plugin-react rules](https://github.com/jsx-eslint/eslint-plugin-react#list-of-supported-rules)).
- [required] **A controlled input has its handler.** A `value` with no `onChange` "will render a read-only field. If the field should be mutable use `defaultValue`. Otherwise, set either `onChange` or `readOnly`" ([input, troubleshooting](https://react.dev/reference/react-dom/components/input)); `react/checked-requires-onchange-or-readonly` checks the `checked` half and is not in `recommended` (eslint-plugin-react rules, as linked).
- [required] **The first client render equals the server's HTML.** react.dev names the usual causes of a mismatch: whitespace around the root, checks like `typeof window !== 'undefined'` in rendering logic, browser-only APIs like `window.matchMedia` in render, and different data on each side; `suppressHydrationWarning` "only works one level deep, and is intended to be an escape hatch" ([hydrateRoot](https://react.dev/reference/react-dom/client/hydrateRoot)). Ids that link a label to its control come from `useId`, which is not for list keys ([useId](https://react.dev/reference/react/useId)). No React lint rule covers hydration; ESLint's `no-restricted-globals` can refuse `window` and `document` in component files ([no-restricted-globals](https://eslint.org/docs/latest/rules/no-restricted-globals)).
- [required] **An external store gives the server a snapshot.** A component that reads a browser value through `useSyncExternalStore` passes `getServerSnapshot`, which "will be used only during server rendering and during hydration", must be "the same between the client and the server", and without which "rendering the component on the server will throw an error" ([useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)). react.dev recommends `useState` and `useReducer` where they will do; the store hook is "mostly useful if you need to integrate with existing non-React code" (same page).

**Cases**
- A component reads `window.innerWidth` in render to pick a layout → the server and client disagree and React warns on hydration; a media query in CSS, or the value read in an effect.
- An effect adds a `resize` listener and returns nothing → under `StrictMode` two listeners are attached in development; return the removal.
- A list of chips keyed by index loses a chip's focus when one is removed → key by the chip's id.
- `id="email"` written into a field component → two fields on one page share it; `useId()`.
- An `OnlineBadge` reads `navigator.onLine` through `useSyncExternalStore` with no third argument → server rendering throws; return the value the server should show from `getServerSnapshot`, the same on both sides.

**Accessibility**
- [required] An id from `useId` keeps `htmlFor`, `aria-describedby` and `aria-labelledby` unique on a page with two instances, so each name and description reaches the right control (1.3.1, 4.1.2).

**Check**
- *Script:* `eslint-plugin-react-hooks` `recommended` and `react/jsx-key` with `--max-warnings 0`; `no-restricted-globals` for `window` and `document` in component files; render each component with `react-dom/server` and hydrate it in a test that fails on a hydration warning; mount and unmount under `StrictMode` and assert no listener or timer is left.
- *Judgement:* Does anything this component renders depend on where it renders?

**Sources:** react.dev, eslint-plugin-react and ESLint as linked; they agree. Which lint rules a preset turns on is the plugin's choice and moves between versions; the rules named here were read on 2026-12-23.

## The native element first, and the ARIA a system adds

**What good looks like**
- [required] The component's root is the native element that has the behaviour: `button`, `a`, `input`, `select`, `textarea`, `dialog`, `details` (code-standard rule 8).
- [strong] ARIA appears only for what the element cannot say: a busy or pending state, an icon to hide, a name for an icon-only control, a disabled control that must stay focusable ([Using ARIA](https://www.w3.org/TR/using-aria/)'s first rule; [ARIA in HTML](https://www.w3.org/TR/html-aria/)).
- [moderate] An icon-only shape cannot be rendered without a name.

**How**
- [required] **The element carries the behaviour** (code-standard rule 8, and [accessibility: the first rule of ARIA](accessibility.md#aria-the-first-rule-and-when-it-is-needed)). In React the native element is the root: no wrapper box between the caller's props and the control.
- [contested] **Loading or pending.** What a loading button does (when it shows, a second press, what is said) is [loading buttons](../ui/components/button.md#loading-buttons); in React: `aria-disabled` while busy, `onClick` dropped and `type` not `submit`, so it stays focusable and does nothing. Announce through a polite status region ([accessibility: live regions](accessibility.md#live-regions-and-status-messages)). `aria-busy` is for a region being updated: it "is commonly used in ARIA live regions to delay announcements until updates are complete" ([MDN aria-busy](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy)); put it on the region that is loading, not on the button.
- [required] **Decorative icons** are code-standard rule 18's; the icon component defaults to hidden and takes a `label` only when it stands alone.
- [moderate] **Icon-only needs a name, by type.** Make the label required in the icon-only shape, so a missing name fails `tsc`, not an audit: `type IconButtonProps = ComponentPropsWithRef<'button'> & { icon: ReactNode; 'aria-label': string }`. Carbon pairs `hasIconOnly` with `iconDescription` "read by screen readers" ([Carbon Button source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Button/Button.tsx)); Primer's IconButton uses `aria-label` and a tooltip from `description` ([Primer IconButton](https://primer.style/product/components/icon-button/)).
- [required] **Disabled versus aria-disabled.** Native `disabled` removes the control from the tab order and from form submission; `aria-disabled="true"` "only semantically exposes" the state, does "not change the focusability", and the component must block the action itself ([MDN aria-disabled](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-disabled)). The APG: "screen reader users are far less likely to discover disabled elements that are not focusable", and asks for one consistent convention ([APG, focusability of disabled controls](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#focusabilityofdisabledcontrols)). Expose both through one prop each: `disabled` (native) and a focusable variant (Fluent's `disabledFocusable`, "to keep a consistent tab order for screen reader and keyboard users", [Fluent Button types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/Button/Button.types.ts); Base UI's `focusableWhenDisabled`, [Base UI Button](https://base-ui.com/react/components/button)). The focusable form renders `aria-disabled="true"`, drops `onClick` and prevents form submission. Both are code-standard rule 9's `the control's own`.
- [strong] **IDs for relationships** come from `useId`, a hook "for generating unique IDs that can be passed to accessibility attributes" that matches between server and client when the trees match ([useId](https://react.dev/reference/react/useId)).

**Cases**
- `<div role="button" onClick>` → `<button type="button">`; the `div` had no Enter, Space or focus.
- `<Button loading>` sets `disabled` → focus falls to `body` mid-action and a keyboard user is lost; `aria-disabled`, focus kept, a status message.
- `<IconButton icon={<Trash/>} />` compiles → make `aria-label` required in the type; `<IconButton aria-label="">` is rejected by the lint code-standard rule 18 names.
- A Save button disabled until the form is valid, and nobody can find out why → the focusable disabled form with a description of what is missing, or leave it enabled and validate on submit. Primer: "Avoid disabling buttons because it will make them inaccessible to users who rely on keyboard navigation" ([Primer Button](https://primer.style/product/components/button/)).

**Accessibility**
- [required] 4.1.2 Name, Role, Value; 2.1.1 Keyboard; 2.4.3 Focus Order (focus kept while loading); 4.1.3 Status Messages (the announcement); 1.1.1 (decorative icons hidden).
- [required] code-standard rules 8, 9, 15 and 18.

**Check**
- *Script:* `tsc --strict` fails `<IconButton icon={…} />` without `aria-label`; render each state in Chrome and run axe-core ([testing: automated checks](testing.md#automated-accessibility-checks-and-their-limits)); assert the loading button is still `document.activeElement` after `loading` turns on; a static scan for `role="button"` and `onClick` on a non-interactive element.
- *Judgement:* For each ARIA attribute the component writes, which native element or attribute was ruled out first?

**Sources:** MDN, APG, Primer, React Aria, Fluent, Base UI and Carbon as linked. On loading, Base Web puts `aria-busy` on the button ([loading buttons](../ui/components/button.md#loading-buttons)), MDN places it on the region being updated, and Primer and React Aria use a focusable button that refuses the action plus an announcement; this page follows Primer and React Aria. On disabled, Primer advises against it altogether; MDN and the APG describe both forms, and the APG asks for one consistent convention.

## Polymorphism: `as`, `asChild`, and when to avoid them

**What good looks like**
- [contested] A component renders one element, the one its behaviour needs.
- [contested] Where a design needs the same look on a different element (a link styled as a button), there are two components, or one documented composition, not a free `as` prop.
- [required] Whatever is rendered keeps its own semantics and keyboard behaviour (WCAG 4.1.2).

**How**
- [strong] **The forms on offer.** MUI's `component` prop "allows you to change the root element" ([MUI composition](https://mui.com/material-ui/guides/composition/)); Chakra's `as` changes "the underlying HTML element" and `asChild` composes "a component's functionality onto its child element" ([Chakra composition](https://chakra-ui.com/docs/components/concepts/composition)); Radix's `asChild` clones the child and passes it "the props and behavior required to make it functional" ([Radix composition](https://www.radix-ui.com/primitives/docs/guides/composition)); Base UI's `render` with `nativeButton={false}` when "the rendered element is not a button" ([Base UI Button](https://base-ui.com/react/components/button)); Carbon's `as` with "Make sure to apply all props to the root node" ([Carbon Button source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Button/Button.tsx)).
- [strong] **The cost.** Every form makes the component's semantics the caller's job: Radix says that if you change the element "it is your responsibility to ensure it remains accessible and functional" (Radix composition). `asChild` is built on cloning, which React calls "uncommon and can lead to fragile code" ([cloneElement](https://react.dev/reference/react/cloneElement)). A polymorphic type is a generic over every element, which slows `tsc` and makes errors hard to read; Chakra notes "we do not infer the underlying component's props from the `as` prop" (Chakra composition).
- [contested] **A link with a button's look: a sibling component or a destination prop.** Primer's changelog lists a `LinkButton` beside `Button` ([@primer/react changelog](https://unpkg.com/@primer/react@38.24.0/CHANGELOG.md)); other systems switch the element inside one `Button` from `href`. The split and its sources are [button: *Buttons that go somewhere*](../ui/components/button.md#buttons-that-go-somewhere); either way the rendered `a` takes no `type` or `disabled`.
- [weak] **Where composition is needed** (a router's `Link` with a button's look), take the element as a slot or style it with the component's exported class, rather than letting any element through.

**Cases**
- `<Button as="a" href="/x">` → the `a` gets `type="button"` and `disabled`, neither of which an `a` has; a `LinkButton`, or a `Button` that renders the `a` itself from `href` ([button: *Buttons that go somewhere*](../ui/components/button.md#buttons-that-go-somewhere)).
- `<Button as="div">` → no focus, no Enter or Space; do not allow `div`.
- `<Tooltip.Trigger asChild><Icon/></Tooltip.Trigger>` → the icon is not focusable, so the tooltip never opens by keyboard; put a `button` in the trigger.

**Accessibility**
- [required] A changed element must still meet 2.1.1 and 4.1.2; `as` makes that a property of every call site rather than of the component.

**Check**
- *Script:* a static scan for `as`, `asChild`, `component` and `render` props on design-system components, each needing a waiver naming the elements allowed.
- *Judgement:* Is this two components with one look?

**Sources:** MUI, Chakra, Radix, Base UI, Carbon, Primer and react.dev as linked. Chakra and Radix favour `asChild` for flexibility; React's own docs call the cloning beneath it fragile. This page follows react.dev's warning against a free `as`; whether the link form is a sibling component or a prop is contested, and [button: *Buttons that go somewhere*](../ui/components/button.md#buttons-that-go-somewhere) names each side.

## Styling hooks and the stylesheet

**What good looks like**
- [required] Variant axes and states are code-standard rule 9's: here `data-appearance="danger"` on the root.
- [contested] The component's own class names are stable and documented; the caller's class is added, never required.
- [required] No variant is drawn with inline `style`; `style` stays the caller's (code-standard rule 9).
- [moderate] The stylesheet arrives in a way the bundler cannot drop and the server can order.

**How**
- [required] **Data attributes for variants and states.** Radix: "When components are stateful, their state will be exposed in a `data-state` attribute" ([Radix styling](https://www.radix-ui.com/primitives/docs/guides/styling)); React Aria exposes "UI states such as pressed, hovered, and selected using data attributes" and gives each component a default class `react-aria-ComponentName` ([React Aria styling](https://react-aria.adobe.com/styling)). For a native state (`:disabled`, `:checked`, `:focus-visible`, `[aria-pressed]`, `[aria-expanded]`) select the real one, never a copy in a data attribute (code-standard rule 9). The generated stylesheet's hooks are `to-code`'s (`tools/component-contract/REFERENCE.md`, *to-code.mjs*).
- [required] **Class merge.** The root gets the component's class and the caller's: `cx('ds-button', className)`. A React root is the native element with no custom-element host, so the generated sheet selects on the component's classes, root and parts, and every variant and state stays an attribute or pseudo-class (code-standard rule 6).
- [strong] **No inline variant styles.** React recommends `className` over `style` except for values known only at runtime ([Common components, style](https://react.dev/reference/react-dom/components/common)). A runtime value the stylesheet must read (a progress percentage) goes in as one custom property, `style={{ '--progress': p }}`, and the sheet uses it.
- [strong] **CSS import side effects.** `import './button.css'` in a component is a side effect: webpack warns that "A CSS file imported for its side effect alone needs to be added to the side effect list so it will not be unintentionally dropped in production mode", fixed with `"sideEffects": ["**/*.css"]` in `package.json` ([webpack tree shaking](https://webpack.js.org/guides/tree-shaking/)). The alternative is one library stylesheet the application links once.
- [required] **React 19 stylesheets.** A `<link rel="stylesheet" precedence="…">` rendered in a component is hoisted into `head`, de-duplicated by `href`, and the component suspends while it loads ([link](https://react.dev/reference/react-dom/components/link)). It suits a component used on few routes; a layered design-system sheet (code-standard rule 4) is simpler linked once.

**Cases**
- `style={{ background: appearance === 'danger' ? 'var(--red)' : … }}` → `data-appearance` and a rule in the sheet; the caller can no longer override it through a custom property (code-standard rule 38).
- `className={appearance}` → a class like `danger` collides with the application's; `data-appearance`.
- A library with `"sideEffects": false` ships, and buttons render unstyled in production only → list the CSS files in `sideEffects`.
- A `data-disabled` mirrored from `disabled` and styled → style `:disabled`; the mirror can disagree with the control.

**Accessibility**
- [required] Styling off `aria-pressed`, `aria-expanded` and `:disabled` means the look cannot drift from what is announced (4.1.2).
- [required] code-standard rules 4, 9, 38 and 62.

**Check**
- *Script:* a static scan for `style=` in component files whose value is not the caller's prop or a single custom property; render each variant with `react-dom/server` and assert the attribute the sheet selects on; `to-code --check` for the generated sheet.
- *Judgement:* Could a caller restyle this variant through a custom property, without fighting specificity?

**Sources:** Radix, React Aria, react.dev and webpack as linked. React Spectrum disagrees on caller classes: it names them `UNSAFE_className` and `UNSAFE_style`, "a last resort", because a future design update "may cause unintended breaking changes" ([React Spectrum styling](https://react-spectrum.adobe.com/react-spectrum/styling.html)), and Atlassian's Button drops `style` ([Atlassian Button](https://atlassian.design/components/button/code)). This page follows Radix, React Aria and react.dev in passing `className` and `style` through, because a component is a native element first, and points callers at custom properties for anything the design governs.

## Server components and `"use client"`

Which component carries `"use client"`, a server-safe component's props, and the HTML before hydration are code-standard rules 47, 43 and 20.

**What good looks like**
- [required] `"use client"` sits on the module, not on a shared index (code-standard rule 47).

**How**
- [required] The split itself, and where the directive goes, is [javascript: client and server boundaries, and islands](javascript.md#client-and-server-boundaries-and-islands) and code-standard rules 43 and 47. What React 19 adds:
- [strong] **What forces the client.** React lists `createContext`, hooks "excluding `use` and `useId`", `forwardRef`, `memo`, `startTransition`, and client APIs ([`'use client'`](https://react.dev/reference/rsc/use-client)). A Button with `ref` as a prop and `useId` needs no directive; the same Button wrapped in `forwardRef` does. One more reason to drop `forwardRef`.
- [strong] **The directive is contagious downwards.** It marks "the module and its transitive dependencies as client code" ([`'use client'`](https://react.dev/reference/rsc/use-client)): a client file that imports the Icon module ships it. Keep shared parts free of client imports.
- [required] **An event handler passed in does not make the leaf a client component.** A server page cannot pass one; a client caller can. The Button stays without a directive and runs wherever its caller runs (code-standard rule 47).
- [strong] **Library packaging.** "If these libraries have been updated to be compatible with React Server Components, then they will already include `'use client'` markers of their own" ([`'use client'`](https://react.dev/reference/rsc/use-client)); keep the directive in the built file, at the very top, above imports.

**Cases**
- `"use client"` at the top of the library's `index.ts` → every component ships to the client; put it on each stateful component's own module.
- A Disclosure that uses `useState` with no directive, imported from a server page → it errors; add `"use client"` to that file.
- A Tooltip uses context for its open state → its provider and trigger are client; the text inside can be server content passed as `children`.

**Check**
- *Script:* render every component without a directive with `react-dom/server` `renderToString` in a Node process with no DOM; it must not throw. A static scan: a file with `useState`, `useEffect`, `useContext`, `createContext`, `forwardRef` or `window`/`document` and no `"use client"` first line is an error, and the reverse is a cost to justify (`tools/css-lint/check.mjs` already gates code-standard rules 43 and 47).
- *Judgement:* Does this component itself hold state, run an effect or touch a browser API?

**Sources:** react.dev as linked. React allows Server Functions to cross the boundary; code-standard rule 43 allows no function at all, so a shared component renders the same in an application and in a story.

## Context, memoisation and error boundaries

How a compound component shares state among its parts, when a component is memoised, and who catches a render error. The open state passed as props is [Controlled and uncontrolled state](#controlled-and-uncontrolled-state)'s; what forces the client is [Server components and `"use client"`](#server-components-and-use-client)'s.

**What good looks like**
- [moderate] A compound component (a Tabs with its List, Tab and Panel) shares its state with its parts through a context it creates and scopes to itself; the caller passes props to the root and never sees the context.
- [moderate] Memoisation is added where a measured re-render is slow, or left to React Compiler; no component relies on `memo` to behave correctly.
- [moderate] A component library ships no error boundary inside its components; the application places them.

**How**
- [moderate] **Context is for parts that cannot take props from the caller.** react.dev: "Just because you need to pass some props several levels deep doesn't mean you should put that information into context"; first pass props, or "Extract components and pass JSX as `children`" ([Passing data deeply with context](https://react.dev/learn/passing-data-deeply-with-context)). The parts of a compound component are the case that needs it: Radix's Popover creates its context with `createContextScope`, so nested popovers do not read each other's ([Radix Popover source](https://github.com/radix-ui/primitives/blob/main/packages/react/popover/src/popover.tsx)), and React Aria Components exports one context per component, such as `ButtonContext`, through which a parent sets its children's props ([React Aria Components `Button.tsx`](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Button.tsx)).
- [required] **A provider sits above the reader.** The provider "needs to be *above* the component doing the `useContext()` call"; without one, the reader gets the default value passed to `createContext` ([useContext](https://react.dev/reference/react/useContext)). A part rendered outside its root finds that default and does nothing; Radix's context helper throws instead, with an error that names the part and says it "must be used within" its root ([Radix `react-context` source](https://github.com/radix-ui/primitives/blob/main/packages/react/context/src/create-context.tsx)).
- [moderate] **A context value object is memoised where its readers re-render too often.** React "automatically re-renders all the children that use a particular context starting from the provider that receives a different `value`", compared with `Object.is`, and "Skipping re-renders with `memo` does not prevent the children receiving fresh context values"; an object built in render is new every time, so wrapping it in `useMemo` and its functions in `useCallback` lets readers skip a render, which react.dev calls "a performance optimization" ([useContext](https://react.dev/reference/react/useContext)). "You should only rely on `useMemo` as a performance optimization. If your code doesn't work without it, find the underlying problem and fix it first" ([useMemo](https://react.dev/reference/react/useMemo)).
- [moderate] **`memo` is an optimisation, never a fix.** "You should only rely on `memo` as a performance optimization. If your code doesn't work without it, find the underlying problem and fix it first"; it "is only valuable when your component re-renders often with the same exact props, and its re-rendering logic is expensive", and with React Compiler "you typically don't need `React.memo` anymore" ([memo](https://react.dev/reference/react/memo)). The libraries agree in practice: Radix wraps one internal style element of its Scroll Area in `React.memo` ([Radix Scroll Area source](https://github.com/radix-ui/primitives/blob/main/packages/react/scroll-area/src/scroll-area.tsx)), and a code search of React Aria Components' source found no `React.memo` (searched 2026-12-24).
- [moderate] **Error boundaries belong to the application.** An error boundary shows "some fallback UI instead of the part that crashed"; it does not catch errors in event handlers, server rendering, the boundary itself or asynchronous code, "There is currently no way to write an Error Boundary as a function component", and where to place one is "where it makes sense to display an error message" ([Component: catching rendering errors](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)). That place is a screen's decision, so neither Radix nor React Spectrum ships one in a component: a code search found `getDerivedStateFromError` only in their stories and docs sites (searched 2026-12-24). A component that can fail reports it, through an `onError` prop or by throwing, and the caller's boundary decides what shows.

**Cases**
- `<Tabs.Tab>` rendered outside `<Tabs>` silently does nothing → read the context through a hook that throws `Tab must be used within Tabs` when it finds the default.
- A Select's provider passes `{ open, setOpen }` built in render, and every option re-renders on each keystroke in an unrelated field → `useMemo` the value, or let React Compiler do it.
- Every component in the library is wrapped in `memo` for performance → the props callers pass are new objects each render, so nothing is skipped and the code is harder to read; remove them and measure.
- A Chart component wraps itself in an error boundary that shows `Something went wrong` → the screen cannot choose its own fallback or log the error; remove it and document what the component throws.

**Accessibility**
- [moderate] An error fallback is content like any other: a heading or text saying what failed and what to do, announced if it replaces content the reader was using ([forms: error messages](../ui/patterns/forms.md#error-messages-and-the-error-summary) for wording; [live regions](accessibility.md#live-regions-and-status-messages)).

**Check**
- *Script:* render each compound part outside its root and assert a named error; a static scan for a context `value={{` object literal with no `useMemo` around it, for `memo(` in component files (each one a cost to justify), and for `getDerivedStateFromError` or `componentDidCatch` outside stories and tests.
- *Judgement:* Does each context exist because its parts cannot take props from the caller?

**Sources:** react.dev, Radix and React Aria Components as linked; the code searches were GitHub code search over each repository on 2026-12-24, and a search that finds nothing is not proof that nothing is there.

## TypeScript strictness and prop documentation

**What good looks like**
- [strong] The library compiles under `"strict": true` with no `any`, explicit or implied.
- [weak] Every component exports its props type by name, `ButtonProps`, beside the component.
- [strong] Each prop the component adds has a one-line JSDoc comment; native props inherit theirs.

**How**
- [strong] **`strict`** "enables a wide range of type checking behavior", including `noImplicitAny` and `strictNullChecks` ([tsconfig strict](https://www.typescriptlang.org/tsconfig/#strict)). "Using `any` disables all further type checking" ([Everyday types, any](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#any)); where a type is truly open, `unknown`.
- [weak] **Export the props type** so callers can extend it (`ComponentProps<typeof Button>` also works, but a name is clearer in docs and errors).
- [strong] **JSDoc on each prop.** React's TypeScript guide documents props in the type: `/** The text to display inside the button */` ([Using TypeScript](https://react.dev/learn/typescript#typescript-with-react-components)); editors show it, and Storybook's docgen reads it into the props table ([Storybook argTypes](https://storybook.js.org/docs/api/arg-types)). Add `@default` where there is one, as Fluent does ([Fluent Button types](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-button/library/src/components/Button/Button.types.ts)).
- [moderate] **Own props are optional, each with a default; required is kept for what nothing can stand in for.** Fluent's Button marks every prop it adds optional with a `@default` (Fluent Button types, as linked), and Carbon's Button marks every own prop optional and adds runtime `propTypes` ([Carbon Button source](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/Button/Button.tsx)). A prop the component cannot render meaningfully without, such as an icon-only button's name, is required in the type (Accessibility, below), never filled by a default.
- [moderate] **A deprecated prop says so in the type.** TSDoc's `@deprecated` tag is followed by a sentence on what replaces it ([TSDoc standard tags](https://github.com/microsoft/tsdoc/blob/main/tsdoc/src/details/StandardTags.ts)); editors strike the name through. Primer adds it in a minor release ([Primer deprecating components](https://github.com/primer/react/blob/main/contributor-docs/deprecating-components.md)); the release side is [generated-code.md](generated-code.md#deprecation-and-semver-of-generated-output).
- [weak] **Make impossible states unrepresentable** with a union of shapes: an icon-only shape requires `aria-label`; a link form (a `LinkButton`, or a `Button` given `href`) requires `href`.

**Cases**
- `props: any` in a generated file → the contract's prop types; nothing in the contract is untyped.
- A JSDoc that says `Figma Role` → say what the prop does to the reader; the Figma name is a mapping fact, kept in the parity mapping.
- `ButtonProps` not exported → a caller re-derives it; export it.
- A `label` prop defaults to `'Label'` → every instance left without a label announces Label; make the name required, or take it from `children`, and give it no default.

**Accessibility**
- [required] Required names in the type (icon-only, a field's label) move 4.1.2 failures from an audit to the compiler.

**Check**
- *Script:* `tsc --noEmit --strict` over the components and their stories; a static scan for `: any`, `as any` and `@ts-ignore`; a scan that every exported component has an exported `<Name>Props` and every own prop a JSDoc line.
- *Judgement:* Does each JSDoc line tell a caller something the name does not?

**Sources:** the TypeScript handbook and tsconfig reference, react.dev, Storybook, Fluent, Carbon, TSDoc and Primer as linked; they agree. Fluent types its props only; Carbon also checks them at run time with `propTypes`.

## Stories in CSF3

**What good looks like**
- [required] One `.stories.tsx` per component, with a typed default export and one named story per meaningful state: each variant, each size where it changes layout, disabled, loading, icon-only, long text, and any state the contract draws (code-standard rule 33).
- [moderate] Args come from the props, so the controls are the API; event props are spies.
- [moderate] Accessibility checks run on every story and fail the build.

**How**
- [moderate] **Typed meta with `satisfies`.** "TypeScript will then report missing required args as well as invalid ones" ([Storybook TypeScript](https://storybook.js.org/docs/writing-stories/typescript)):
  ```tsx
  import type { Meta, StoryObj } from '@storybook/react-vite';
  import { fn } from 'storybook/test';
  import { Button } from './button';

  const meta = {
    component: Button,
    args: { children: 'Save', onClick: fn() },
    parameters: { a11y: { test: 'error' } },
  } satisfies Meta<typeof Button>;
  export default meta;
  type Story = StoryObj<typeof meta>;

  export const Primary = { args: { appearance: 'primary' } } satisfies Story;
  export const Disabled = { args: { disabled: true } } satisfies Story;
  ```
- [strong] **Types from the framework's package.** `Meta` and `StoryObj` are imported from the Storybook framework the project installs (`@storybook/react-vite`, `@storybook/nextjs-vite`), not the renderer's `@storybook/react`, which a project on a framework package does not depend on: `tsc` cannot resolve it (found generating 63 components into a Next.js project, 2026-10-30; [Storybook TypeScript](https://storybook.js.org/docs/writing-stories/typescript)).
- [strong] **What a story is.** "A story captures the rendered state of a UI component"; the default export "controls how Storybook lists your stories", and "each story is a named export within the file" ([Writing stories](https://storybook.js.org/docs/writing-stories), [CSF](https://storybook.js.org/docs/api/csf)). CSF3 renders the component with its args when `render` is omitted.
- [moderate] **argTypes from the component.** Storybook infers them from the TypeScript sources, "read on the Storybook server with React Component Meta, or react-docgen / react-docgen-typescript if you turn the server off"; state only what inference cannot (`options` for a union, `table: { disable: true }` to hide a row) ([argTypes](https://storybook.js.org/docs/api/arg-types)).
- [moderate] **Handlers as spies.** "The recommended way is to assign `fn()` to an arg", imported from `storybook/test`; `argTypesRegex` "is not the recommended way" ([Actions](https://storybook.js.org/docs/essentials/actions)).
- [moderate] **Accessibility addon.** Built on axe-core; `parameters.a11y.test` is `'off'`, `'todo'` (warn) or `'error'` (fail in CI) ([Storybook accessibility testing](https://storybook.js.org/docs/writing-tests/accessibility-testing)). Set `'error'` in the meta.
- [moderate] **Interaction states with `play`.** A story's `play` function runs after render ([CSF](https://storybook.js.org/docs/api/csf)): open a menu, focus a field, then let the a11y check run on the opened state.
- [weak] The parity mapping names stories by id, so story names are stable (the `design-code-parity` skill).

**Cases**
- One `Default` story with every prop as a control → a reviewer and a test runner see one state; a story per state.
- `export default { component: Button }` untyped → a required arg missing from a story compiles; `satisfies Meta<typeof Button>`.
- `onClick: () => {}` in args → nothing is recorded; `fn()`.
- An icon-only story without `aria-label` → `tsc` fails it if the type requires it, and axe fails it if not.

**Accessibility**
- [required] axe on each story covers part of 1.1.1, 1.3.1, 1.4.3 and 4.1.2 per state; what it cannot judge is [testing.md](testing.md#automated-accessibility-checks-and-their-limits)'s.

**Check**
- *Script:* `tsc --strict` over the stories; a static scan that the meta uses `satisfies Meta<typeof …>`, sets `a11y.test: 'error'`, and has a named export for each value of each union prop and each boolean the contract draws; the Storybook test runner or Vitest addon in CI.
- *Judgement:* Is there a state a person meets that no story shows?

**Sources:** Storybook as linked. Storybook's docs show one story per variant but do not say `a story per state`; code-standard rule 33 requires it, because parity proves the set.

## Tests: render, role queries, axe

**What good looks like**
- [strong] Each component renders on the server without a DOM and in a browser with one.
- [strong] Tests find elements by role and accessible name, and act as a person does.
- [weak] axe-core runs on each rendered state in a real browser engine.

**How**
- [required] **Server render.** `renderToString` produces "the initial non-interactive HTML output" ([renderToString](https://react.dev/reference/react-dom/server/renderToString)); asserting on it proves a component without a directive is server-safe and its markup carries the hooks the sheet needs.
- [required] **Role queries.** Testing Library: "The more your tests resemble the way your software is used, the more confidence they can give you", and tests "deal with DOM nodes rather than component instances" ([Guiding principles](https://testing-library.com/docs/guiding-principles/)); `getByRole` "should be your top preference for just about everything", `getByTestId` only "where you can't match by role or text" ([Queries, priority](https://testing-library.com/docs/queries/about/#priority)). The levels and why are [testing: what to test at which level](testing.md#what-to-test-at-which-level).
- [weak] **axe in a real browser.** axe-core "can find on average 57% of WCAG issues automatically" and reports "incomplete" where unsure; its `color-contrast` rule does not work in jsdom ([axe-core](https://github.com/dequelabs/axe-core)). Run it in Chrome, per theme, after opening anything that opens ([testing: automated checks](testing.md#automated-accessibility-checks-and-their-limits)).
- [weak] **What to assert per component**: the role and name; that the native attributes and `ref` pass through; each event fires from mouse and keyboard; controlled and uncontrolled both work; the disabled forms (focusable or not) behave as named; the loading state keeps focus and announces.

**Cases**
- A test finds the button by `.ds-button` → `getByRole('button', { name: 'Save' })`; the test then fails when the name breaks, which is what a person notices.
- axe runs in jsdom and passes contrast → it never checked it; run it in a browser.
- A component imports `window` at module scope and its unit tests pass in jsdom → `renderToString` in plain Node catches it.

**Accessibility**
- [required] Role-and-name queries exercise 4.1.2 on every run; keyboard steps exercise 2.1.1.

**Check**
- *Script:* the three runs above (`renderToString` in Node, Testing Library by role, axe-core in Chrome); fail the run if a component has no test file or a story set to `a11y.test: 'off'` without a reason (code-standard rule 41).
- *Judgement:* For this component's riskiest behaviour, which test would fail if it broke?

**Sources:** react.dev, Testing Library and axe-core as linked; they agree with [testing.md](testing.md).

---

**Note on sources.** react.dev has no current accessibility page; its old one is on the legacy site, which "is no longer updated" ([legacy Accessibility](https://legacy.reactjs.org/docs/accessibility.html)), so this page cites MDN, the APG and the toolkit's [accessibility.md](accessibility.md) for accessibility. Shopify's Polaris React is deprecated and archived in favour of Polaris Web Components ([polaris-react](https://github.com/Shopify/polaris-react)); it is not used as evidence here.
