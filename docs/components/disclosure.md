---
name: disclosure
title: Disclosure
description: A zero-JavaScript expandable section built on native <details>/<summary> — the browser supplies keyboard, role, and state, and find-in-page opens closed blocks.
category: content
a11y_summary: Native <details>/<summary> does everything (keyboard, aria-expanded, find-in-page reveal); the kit adds a forced-colors-proof drawn caret, a print restore, and a build guard that refuses a blank summary.
---

## Install

```bash
npx shadcn@latest add @blocks/disclosure
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/disclosure/` (`Disclosure.astro`,
`disclosure.css`, `guards.ts`) into your components directory, keeping the
three files siblings — the skin imports the other two by relative path. Then
install `@blocks-md/core` and load its stylesheet once per site:

```bash
pnpm add @blocks-md/core
```

```css
/* global.css — must load before any component stylesheet */
@import "@blocks-md/core/styles/blocks.css";
```

`blocks.css` declares the cascade-layer order and ships the `--blocks-*`
tokens and the focus ring the component consumes. Without it the component
falls back to system colours and square corners — legible, but not the kit.

## Usage

Astro / MDX:

```astro
---
import Disclosure from "@/components/blocks/disclosure/Disclosure.astro";
---

<Disclosure summary="The full nginx config">

Everything folded away goes in the slot: paragraphs, code fences, lists,
even another disclosure.

</Disclosure>
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one:

```html
<details class="blocks-disclosure" data-blocks-part="disclosure-root">
  <summary class="blocks-disclosure__summary" data-blocks-part="disclosure-summary">
    The full nginx config
  </summary>
  <div class="blocks-disclosure__body" data-blocks-part="disclosure-body">

  Markdown keeps working inside the wrapper if it is separated by blank lines.

  </div>
</details>
```

Wire the hand-written path into your build so a stripped disclosure refuses
to build (see Accessibility → build guards):

```ts
import { assertDisclosureMarkup } from '@/components/blocks/disclosure/guards';

// wherever you load content, e.g. per collection entry:
assertDisclosureMarkup(entry.body, `src/content/posts/${entry.id}.md`);
```

Open on arrival, for content that is the main line of the argument and only
being offered a way out of the way again:

```astro
<Disclosure summary="Methodology" open>…</Disclosure>
```

There is no script to import. The component ships no JavaScript at all: the
browser supplies the toggle, the keyboard, `aria-expanded`, and find-in-page
reveal of closed content.

## Props

| Name      | Type      | Default | Description                                                                                                                                                                          |
| --------- | --------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `summary` | `string`  | —       | Required. The visible line and the control's accessible name. Write what is inside ("The full nginx config"), never what the control does ("Show more"). Blank fails the build.        |
| `open`    | `boolean` | `false` | Open on arrival. This is the platform's own attribute, so the open-by-default variant is the same element in its other state — the browser keeps `aria-expanded` in step on its own.   |
| `class`   | `string`  | —       | Extra classes appended to the root `<details>`.                                                                                                                                        |

## Anatomy

```text
details.blocks-disclosure            data-blocks-part="disclosure-root"
├── summary.blocks-disclosure__summary   data-blocks-part="disclosure-summary"
│   └── ::after                          the caret (pseudo-element — no part
│                                        attribute possible; target it via the
│                                        summary part, size it via the token)
└── div.blocks-disclosure__body          data-blocks-part="disclosure-body"
    └── slotted content
```

All three elements are required. The body wrapper is not cosmetic: the
summary owns its own padding so the pointer target and the focus ring span
the full width of the box, which means the content's padding cannot live on
the `<details>` and lives on the wrapper instead. The summary's class may be
omitted in hand-written markup — a `.blocks-disclosure > summary` selector
catches the classless form — but keeping it is what the copy block shows.

## Theming

Component-local tokens (set them on `.blocks-disclosure` or any ancestor):

| Token                       | Default   | Description                                                                                                                     |
| --------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `--blocks-disclosure-caret` | `0.75rem` | Painted height of the caret. The box it is drawn from is derived (`/ 1.4142`), so one number resizes the whole mark honestly.    |
| `--blocks-disclosure-flow`  | `1.35em`  | Vertical rhythm between the body's children. Block elements (`pre`, lists, tables, nested `details`) claim `--blocks-space-8`.  |

Global tokens consumed: `--blocks-ink`, `--blocks-ink-dim`,
`--blocks-accent`, `--blocks-bg-row`, `--blocks-rule`, `--blocks-hairline`,
`--blocks-radius-3`, `--blocks-fs-body`, `--blocks-lh-normal`,
`--blocks-weight-medium`, `--blocks-space-3/4/8`,
`--blocks-transition-quick`.

Styling by part — component CSS lives in `@layer blocks.components`, so any
unlayered consumer rule wins without specificity games:

```css
/* A quieter summary row and a larger caret */
[data-blocks-part="disclosure-summary"] {
  font-weight: 400;
}

[data-blocks-part="disclosure-root"] {
  --blocks-disclosure-caret: 1rem;
}

/* The caret itself (pseudo-element of the summary) */
[data-blocks-part="disclosure-summary"]::after {
  border-width: 3px;
}
```

## Accessibility

**Semantics.** Native `<details>`/`<summary>`. The summary is the control
and its text is the accessible name — document text, never ARIA
(conventions §5). The browser exposes the expanded/collapsed state itself;
no ARIA attribute is written, so none can go stale. Because nothing is
hidden by CSS and no script reveals anything, there is no
`data-blocks-ready` gate: the served HTML is the whole component, identical
with JavaScript disabled, because there is no JavaScript.

**Keyboard.**

| Key             | Action                                        |
| --------------- | --------------------------------------------- |
| `Tab`           | Moves focus to the summary (browser-supplied) |
| `Enter`/`Space` | Toggles open/closed (browser-supplied)        |
| `Ctrl/Cmd+F`    | Find-in-page reveals matches inside a closed disclosure — the engine expands the block around the match |

The focus ring is the kit-wide ring from `base.css`, drawn around the
full-width summary row (46.5px tall at a 16px root — arithmetic in
`disclosure.css`, clearing the 44px WCAG 2.5.5 ideal). The component never
suppresses or restyles it.

**State, two channels.** Open is carried by the caret's angle and by the
content being present — shape and text, never colour (WCAG 1.4.1). Hover is
an affordance only and says nothing about state. Under
`prefers-reduced-motion` the caret's travel is removed by the central token
collapse but its angle still lands in both positions: reduced motion removes
travel, never state (conventions §3, exemption commented in the CSS).

**Forced colors.** The caret is drawn from two borders precisely because
Windows High Contrast repaints `border-color` with the text colour and
leaves border width alone — a masked or clip-pathed mark is erased, this one
is repainted. The stylesheet's `forced-colors` block additionally moves the
hover cue to `Highlight` so it survives the palette swap.

**Print.** Every disclosure prints open (`::details-content` unhidden), and
the caret prints at its open angle so the paper does not contradict itself.
Engines too old for `::details-content` print the summary alone.

**What the build guards enforce.** A blank or whitespace-only `summary`
prop fails the build with a corrective message (`guards.ts`): a `<details>`
without a summary is labelled by the browser in the browser's language —
Chrome announces "Details" on a page that is not about details.

**On the hand-written path**, `assertDisclosureMarkup(body, file)` refuses
the three ways trimmed markup loses the component: a `.blocks-disclosure`
that is not a `<details>` (a hand-rolled `<div>` + `<button>` loses
find-in-page reveal, invisibly), one that lost its `<summary>` or whose
summary is empty, and one that lost its body wrapper. Nested disclosures are
counted correctly, and markup inside code fences is ignored, so a post that
documents this very block does not fail on its own example. In `"mdx"` mode
it refuses hand-written disclosure markup outright — MDX passes literal HTML
through as JSX, where the blank-summary refusal never runs.

**Support matrix.**

| Screen reader / Browser  | Status           |
| ------------------------ | ---------------- |
| NVDA / Firefox           | not yet verified |
| JAWS / Chrome            | not yet verified |
| VoiceOver / Safari       | not yet verified |
| TalkBack / Chrome        | not yet verified |

## Anti-patterns

- **Do not write "Show more" / "Details" / "Click to expand" summaries.**
  The summary is the control's accessible name. A page of "Show more" rows
  gives a screen-reader user a controls list where every entry is the same
  word — the same defect as a page of "click here" links. Name the content:
  "The full nginx config".
- **Do not rebuild this as a `<div>` + `<button>`.** A hand-rolled
  disclosure loses find-in-page reveal of closed content, and the failure is
  invisible: searching for a word inside it looks exactly like the word not
  being on the page. It also takes on manual `aria-expanded` bookkeeping the
  native element does for free — and a stale `aria-expanded` is worse than
  none.
- **Do not paste an SVG caret into the summary.** Hand-written markdown gets
  copied and trimmed; the SVG is the first thing cut, and since
  `list-style: none` has already removed the native marker, the result is a
  bold sentence with no affordance at all. The kit's caret is a
  pseudo-element on the class precisely so there is nothing in content to
  trim.
- **Do not animate the reveal with `max-height`.** The number is a guess,
  and guessing low crops content silently. The honest stack
  (`::details-content` + `interpolate-size` + `transition-behavior`) is
  unevenly supported, so it animates in some engines and jumps in others.
  The jump cut is the correct answer; only the caret turns.
- **Do not drop the body wrapper.** `<div class="blocks-disclosure__body">`
  carries the content padding, because the summary needs its own so the
  pointer row and focus ring span the whole box. Without the wrapper the
  content sits flush against the border on three sides — rendered, and
  visibly wrong.
- **Do not put links or buttons inside the summary.** The summary is
  already a control; a control inside a control makes activation ambiguous
  (does Enter follow the link or toggle the block?) and announcement
  unpredictable across ATs.
- **Do not fold away content everyone must read.** A disclosure is for the
  long version, the full config, the aside. If skipping it breaks the
  argument, it is not optional content — put it in the document, or use
  `open` and accept that folding is only being offered, not presumed.
- **Do not carry the open state in colour.** The caret's angle and the
  content's presence are the state's two channels (WCAG 1.4.1). A theme that
  restyles the caret must keep the two angles distinguishable.
