---
name: outcome
title: Outcome
description: Static stat block that states one result as one real sentence — value, label, and a required basis — with the visual hierarchy painted on by CSS, so the number can never be read without its baseline. Zero JavaScript; a build guard refuses an unqualified stat.
category: content
a11y_summary: One <p>, one sentence with real punctuation — assistive technology reads a single claim, never a big number and an orphaned caption; the required basis is a build error to omit, and no colour ever signals direction (WCAG 1.4.1).
---

## Install

```bash
npx shadcn@latest add @blocks/outcome
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/outcome/` into your project (conventionally
`src/components/blocks/outcome/`) — `Outcome.astro`, `outcome.css`, and
`guards.ts` travel together. The component paints inside
`@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the outcome is static content and ships zero
JavaScript.

## Usage

Astro (or MDX with the component available):

```astro
---
import Outcome from '@/components/blocks/outcome/Outcome.astro';
---

<Outcome
  value="41%"
  label="fewer failed verifications"
  basis="against the 2022 baseline, over six months of live traffic"
/>
```

That renders — and, to a screen reader, *reads* — as one sentence:

> 41% fewer failed verifications, against the 2022 baseline, over six months
> of live traffic.

The component writes the comma between the parts and the full stop at the
end, so the props carry no trailing punctuation (a trailing comma or period
is a build error, not a silent trim). Stacked outcomes close up into a list
of results automatically — just render them adjacent.

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one:

```html
<p class="blocks-outcome" data-blocks-part="outcome"><span class="blocks-outcome__value blocks-tabular" data-blocks-part="outcome-value">41%</span> <span class="blocks-outcome__claim" data-blocks-part="outcome-claim"><span class="blocks-outcome__label" data-blocks-part="outcome-label">fewer failed verifications</span>, <span class="blocks-outcome__basis" data-blocks-part="outcome-basis">against the 2022 baseline, over six months of live traffic</span>.</span></p>
```

(The space between the value span and the claim span is load-bearing: the
value renders as a block either way, but without the space the paragraph's
flat text is "41%fewer failed verifications" — a block boundary is a line
break to most assistive technology but is not guaranteed to be a word
boundary to any of it.)

Wire the hand-written path into your build so a stripped outcome refuses to
build (see Accessibility → build guards):

```ts
import { assertOutcomeMarkup } from '@/components/blocks/outcome/guards';

// wherever you load content, e.g. per collection entry:
assertOutcomeMarkup(entry.body, `src/content/posts/${entry.id}.md`);

// component-capable content (.mdx) runs the same guard with format "mdx",
// which refuses hand-written outcome markup outright — there the component
// is available, and only the component runs the empty-part and punctuation
// refusals:
assertOutcomeMarkup(entry.body, `src/content/posts/${entry.id}.mdx`, 'mdx');
```

## Props

| Name    | Type     | Default      | Description                                                                                                                                                                                                                             |
| ------- | -------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value` | `string` | — (required) | The figure, written exactly as it should read: `"41%"`, `"3.2x"`, `"11 seconds"`. Set in tabular numerals so a column of these lines up. Empty is a build error.                                                                          |
| `label` | `string` | — (required) | What the figure measures, continuing straight on from it with no leading article: `"fewer failed verifications"`, `"faster to first scan"`. No trailing punctuation — the block writes the comma. Empty or punctuated is a build error.  |
| `basis` | `string` | — (required) | What the figure is measured against, or over what span: `"against the 2022 baseline"`, `"over six months of live traffic"`. **This is the field that turns a number into a result, and omitting it is a build error, not a layout choice.** No trailing punctuation — the block writes the full stop. |
| `class` | `string` | —            | Extra classes on the root, appended after the component's own.                                                                                                                                                                           |

There is deliberately no `tone`, `trend`, or `color` prop. Direction lives in
the words — "fewer", "faster", "down from" — where every reader receives it.

## Anatomy

```text
p.blocks-outcome                              data-blocks-part="outcome"
├── span.blocks-outcome__value.blocks-tabular data-blocks-part="outcome-value"   (the figure, display size)
├── " "                                       (explicit text node — keeps the flat string a sentence)
└── span.blocks-outcome__claim                data-blocks-part="outcome-claim"
    ├── span.blocks-outcome__label            data-blocks-part="outcome-label"   (what it measures)
    ├── ", "                                  (real comma, written by the block)
    ├── span.blocks-outcome__basis            data-blocks-part="outcome-basis"   (what it is measured against)
    └── "."                                   (real full stop, written by the block)
```

A `<p>`, not a `<div>`, and the three spans are inline children of it: that
is what makes the accessibility tree hold one paragraph of continuous text
rather than three siblings. The stacked visual arrangement is entirely
`display: block` in CSS — DOM order and the flat text stay one readable
sentence, and the punctuation a reader hears is the punctuation a reader
sees.

## Theming

Component-local tokens (the per-instance API):

| Token                          | Default            | Description                                                                                                        |
| ------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `--blocks-outcome-margin-block`| `--blocks-space-8` | Block margins on the root. Collapsing margins mean an existing prose flow system's gap wins where it is larger; unlayered consumer flow rules beat the layer outright. |
| `--blocks-outcome-stack`       | `--blocks-space-6` | The gap between adjacent outcomes — stacked results close up into a list rather than each claiming a full block of air. Applied to both sides of the seam (via `:has()`; engines without it degrade to the ordinary gap). |

Every element carries a `data-blocks-part` hook (`outcome`, `outcome-value`,
`outcome-claim`, `outcome-label`, `outcome-basis`). Example — smaller figures
inside a sidebar of results:

```css
.report-rail [data-blocks-part='outcome-value'] {
  font-size: var(--blocks-fs-title);
}
```

The type ramp is the kit's: the value asks for `--blocks-fs-display` /
`--blocks-font-display`, the claim for `--blocks-fs-prose`. Retheme through
those tokens rather than restyling the spans directly where possible.

## Accessibility

**Semantics.** One paragraph, zero ARIA. The entire mechanism is that the
markup is a single `<p>` whose value, label, and basis are inline spans, with
a real comma and a real full stop as document text: a screen reader receives
"41% fewer failed verifications, against the 2022 baseline, over six months
of live traffic." as one claim with ordinary sentence prosody. Nothing is
hidden, nothing is duplicated for assistive technology, and no visually
hidden separators prop up the reading — what is heard is what is seen. The
visual hierarchy (display-size figure, prose-weight label, quieter basis) is
painted on by CSS and carries no meaning of its own: under forced colours
the two inks collapse into `CanvasText` and nothing is lost, because the
sentence is the meaning. There is no tone variant, so no colour ever encodes
"good" or "bad" (WCAG 1.4.1) — direction is stated in words, which is also
the only channel every reader shares.

**Keyboard.**

| Key | Result                                                                                        |
| --- | --------------------------------------------------------------------------------------------- |
| —   | The outcome adds nothing focusable. It is static text; nothing here traps or reorders focus. |

**Screen reader behaviour.** Read in document order as continuous text:
figure, space, label, comma, basis, full stop. The figure is announced first
— "41%" — and the sentence continues through its measure to its baseline, so
the number is never announced without the claim that qualifies it. The
tabular-numeral presentation is `font-variant-numeric`, purely visual; the
underlying text is the figure as written.

**What the build guards enforce.** `assertOutcome(value, label, basis)` runs
in the component's frontmatter and throws at build time — with a message
that names the offending block by its value and prints the fix — when any
part is empty or whitespace, with the basis omission getting the corrective
message the component exists for ("A figure with no baseline and no period
is a number rather than a result. Say what it is measured against, or over
what span…"), and when `label` or `basis` ends in punctuation the block
already writes (refused rather than silently trimmed). For hand-written
markup, `assertOutcomeMarkup(body, file, format?)` in its default `"md"`
form refuses a body whose outcomes outnumber their `blocks-outcome__value`,
`__label`, or `__basis` spans, and an outcome whose root element is not a
`<p>` — the shape that would pass every count while splitting the sentence
into fragments. Class attributes are matched as exact tokens, so a
consumer's own `blocks-outcome-note` never counts as an outcome. With
`format: "mdx"` it instead refuses hand-written outcome markup entirely and
points at `<Outcome>`: MDX passes literal HTML straight through, so the
counting checks are the weaker half of the contract there — only the
component runs the empty-part and punctuation refusals, and an MDX file has
the component available. Every message names the file and prints the fix.
Fenced and inline code are stripped first, so documenting these copy blocks
in a post does not trip the rules.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## Anti-patterns

- **Do not render an unqualified stat.** The failure this component refuses
  is the one every case study ships and no other kit rejects:

  ```html
  <!-- Refused: a number wearing the costume of a result. -->
  <div class="stat">
    <div class="stat-number">+340%</div>
    <div class="stat-caption">engagement</div>
  </div>
  ```

  There is no denominator here — +340% of *what*, measured *how*, since
  *when*? Visually it reads as evidence while carrying none, and readers who
  process numbers slowly, or who rely on explicit context rather than
  inference, are exactly the readers a floating figure misleads: the
  cognitive work of reconstructing the missing claim is pushed onto the
  people least served by it. To a screen reader it is worse still — two
  sibling fragments, "Three hundred forty percent." "Engagement." — with
  nothing joining them into a claim at all. This is why `basis` is required
  and why omitting it is a build error rather than a rhetorical choice
  nobody notices: the unqualified version is precisely the one that gets
  written when the real comparison turns out to be inconvenient.
- **Do not restructure the markup into sibling blocks.** A `<div>` holding a
  value div and a caption div passes a visual diff and recreates the
  fragment reading above. The `<p>`-with-inline-spans shape *is* the
  component; the markdown guard refuses a root that is not a `<p>`.
- **Do not add trailing punctuation to `label` or `basis`.** The block
  writes the comma between the parts and the full stop at the end;
  supplying either produces "verifications,, against" on screen and a
  doubled stop in a reader's prosody. Refused at build rather than silently
  trimmed — quietly editing an author's copy is how a component grows a
  rule nobody knows about.
- **Do not colour the value to signal direction.** A green "up" and a red
  "down" is meaning carried by colour alone (WCAG 1.4.1), and it is also a
  judgement the component cannot make — 41% *fewer* failures is good; 41%
  *fewer* signups is not. Direction lives in the words, where every reader
  receives it. There is no tone prop; do not add one via `class`.
- **Do not hide the basis visually** (a tooltip, a `title`, a
  `blocks-visually-hidden` span) to keep the layout "clean". A baseline only
  screen readers receive is the dishonest stat block with an accessible
  alibi: the sighted reader is still shown an unqualified number. The basis
  is quieter by design, but it is visible by contract.
- **Do not drop the space between the value span and the claim span** when
  hand-writing the markup. The value is a block visually either way, but the
  paragraph's flat text becomes "41%fewer failed verifications" — a block
  boundary is not a word boundary to assistive technology, and the run-on
  has no audible seam.
