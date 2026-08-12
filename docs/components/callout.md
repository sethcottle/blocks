---
name: callout
title: Callout
description: Static aside for long-form prose with three variants — note, warning, insight — each signalled by an inlined icon, a printed word, and a border weight, never by colour alone. Zero JavaScript; served HTML is the whole component.
category: content
a11y_summary: Variant meaning is document text plus a decorative drawing (WCAG 1.4.1 three-channel signalling); no landmark or role noise; build guards refuse a callout stripped to a colour-only box.
---

## Install

```bash
npx shadcn@latest add @blocks/callout
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/callout/` into your project (conventionally
`src/components/blocks/callout/`) — `Callout.astro`, `callout.css`, and
`guards.ts` travel together. The component paints inside
`@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the callout is static content and ships zero
JavaScript.

## Usage

Astro (or MDX with the component available):

```astro
---
import Callout from '@/components/blocks/callout/Callout.astro';
---

<Callout type="note">
  <p>Applies to projects created after the 2.0 migration.</p>
</Callout>

<Callout type="warning" label="Known limit">
  <p>The importer reads the first sheet of a workbook and ignores the rest.</p>
</Callout>

<Callout type="insight">
  <p>Shipping the fallback first is what made the enhancement testable.</p>
</Callout>
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one:

```html
<div class="blocks-callout blocks-callout--warning" data-blocks-part="callout">
  <p class="blocks-callout__label" data-blocks-part="callout-label"><svg class="blocks-callout__mark" data-blocks-part="callout-mark" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false"><path d="M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z"></path></svg> Warning</p>
  <div class="blocks-callout__body" data-blocks-part="callout-body">
    <p>The importer reads the first sheet of a workbook and ignores the rest.</p>
  </div>
</div>
```

(The `note` and `insight` path data live in `Callout.astro`'s `VARIANTS`
record — Phosphor `info` and `lightbulb`, same viewBox.)

Wire the hand-written path into your build so a stripped callout refuses to
build (see Accessibility → build guards):

```ts
import { assertCalloutMarkup } from '@/components/blocks/callout/guards';

// wherever you load content, e.g. per collection entry:
assertCalloutMarkup(entry.body, `src/content/posts/${entry.id}.md`);
```

## Props

| Name    | Type                               | Default          | Description                                                                                                                                                                                                    |
| ------- | ---------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`  | `'note' \| 'warning' \| 'insight'` | — (required)     | Which kind. Drives the icon and the printed word together, so they cannot disagree. An unknown value is a build error, not an empty box.                                                                         |
| `label` | `string`                           | The variant word | Overrides the printed word when the default is right about the kind and wrong about the subject ("Known limit", "What we would change"). Also the localisation surface: the defaults are English — `Note`, `Warning`, `Insight` — and passing a translated word here replaces the entire visible/announced string. Never removable; an empty string is a build error. |
| `class` | `string`                           | —                | Extra classes on the root, appended after the component's own.                                                                                                                                                  |

## Anatomy

```text
div.blocks-callout.blocks-callout--{type}     data-blocks-part="callout"
├── p.blocks-callout__label                   data-blocks-part="callout-label"
│   ├── svg.blocks-callout__mark              data-blocks-part="callout-mark"   (aria-hidden, focusable="false")
│   │   └── path                              (Phosphor drawing, fill: currentColor)
│   └── " " + the printed word                (real document text — "Note" / "Warning" / "Insight" / label override)
└── div.blocks-callout__body                  data-blocks-part="callout-body"
    └── slotted prose
```

The label is a `<p>`, not a heading: a callout is an aside, and headings
inside asides become phantom stops for readers navigating by heading. The
space between `</svg>` and the word is an explicit text node so the
component-rendered and hand-written forms emit identical bytes.

## Theming

Component-local tokens (the per-instance API):

| Token                   | Default (set per variant)                                                                             | Description                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `--blocks-callout-edge` | note → `--blocks-rule-strong` · warning → `--blocks-ink-2` · insight → `--blocks-accent`               | Colour of the 2px inline-start border — the third and weakest variant channel. The weight, not the hue, is the signal. |
| `--blocks-callout-padding-block` | `--blocks-space-3` (0.75rem) | Space above the label and below the last line. Matches shadcn's alert; an aside is a short interruption, and a taller band makes it read as a plate. |
| `--blocks-callout-padding-inline` | `--blocks-space-5` (1.25rem) | Space either side. Deliberately larger than the block axis: the leading edge is 2px of it, and text set hard against a loud edge is harder to read than text against a hairline. |

Every element carries a `data-blocks-part` hook (`callout`, `callout-label`,
`callout-mark`, `callout-body`). Example — quiet every callout inside a
changelog column:

```css
.changelog [data-blocks-part='callout'] {
  --blocks-callout-edge: var(--blocks-rule);
  background-color: var(--blocks-bg-ground);
}
```

Spacing between a callout and the surrounding prose is deliberately the
consumer's: the component sets no external margins, so it joins whatever flow
rhythm your prose stylesheet runs (the source site used
`.prose > .callout { --flow-space: … }`). If your pipeline has no flow
system, add one rule: `[data-blocks-part='callout'] { margin-block: 2rem }`.

## Accessibility

**Semantics.** A plain `<div>` — no landmark, no role, on purpose. `<aside>`
publishes a complementary landmark for what is often two sentences, and
`role="note"` buys an announcement that varies by screen reader for something
the printed word already says out loud. The variant is stated three ways:
the drawing (decorative, `aria-hidden`), the printed word (real document
text — it survives machine translation and composes into any accessible
name), and the border weight. Colour is never the only channel (WCAG 1.4.1);
remove it entirely and the three variants remain three variants. Forced
colours keeps all three channels: the drawing follows `currentColor` into
`CanvasText`, the word is text, and border *width* survives repainting.

**The default palette runs that test for real, and two of the three edges now
land on the same colour.** Since the kit adopted shadcn's neutrals, every
colour it ships has zero chroma — there is no red and no amber to reach for,
and `--blocks-accent` is a near-black on light and a near-white on dark.
Measured between the edge colours themselves, warning (`--blocks-ink-2`) and
insight (`--blocks-accent`) are 1.23:1 apart in light and 1.10:1 in dark:
indistinguishable. Note's edge (`--blocks-rule-strong`) still separates
clearly from both — 9.81:1 / 9.67:1 against warning's and 12.09:1 / 10.63:1
against insight's — so the ladder has two visible rungs at the default rather
than three. This is recorded rather than patched, and no colour was
reintroduced to fix it: the edge is the third and weakest channel by design,
the drawing and the printed word are what carry the variant, and the build
guards refuse a callout missing either. Setting `--primary` — the same
variable a shadcn project sets for its own brand colour — separates the two
again for free, with the insight edge taking the brand and the warning edge
staying neutral ink.

**Keyboard.**

| Key | Result                                                                                             |
| --- | -------------------------------------------------------------------------------------------------- |
| —   | The callout adds nothing focusable. Slotted links and controls keep their own native behaviour. |

**Screen reader behaviour.** The label is read as ordinary text — "Note" /
"Warning" / "Insight" (or the `label` override) — immediately before the body,
in document order. The label is set in the source's own casing and is no longer
uppercased by CSS: `text-transform` leaks into the accessibility tree — Chrome
computes StaticText runs from rendered text, so an uppercased "Note" reached
the platform as "NOTE", and no attribute can rename a text run. The casing is
`--blocks-label-transform` (default `none`); set it to `uppercase` to take the
old presentation back. The icon
is silent: it is the same word, drawn, and labelling it would announce
"warning Warning".

**What the build guards enforce.** The component throws at build time on an
unknown `type` and on an empty/whitespace `label` override (an empty string
type-checks and would render the colour-only callout this component exists to
prevent). For hand-written markup, `assertCalloutMarkup(body, file)` refuses
a body whose callouts outnumber their icons (`blocks-callout__mark`) or
labels (`blocks-callout__label`), and a callout whose opening tag names no
variant (`blocks-callout--note|warning|insight`). Every message names the
file and prints the fix. Fenced and inline code are stripped first, so
documenting these copy blocks in a post does not trip the rules.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## Anti-patterns

- **Do not strip the icon or the label when hand-writing a callout.** The
  drawing and the word are the signal, not decoration on top of a colour: a
  bare bordered box is one cue, invisible in a diff and invisible on screen
  to the person writing it — and unreadable to a reader who cannot separate
  the hues. This is exactly what the guard refuses; copy the whole block
  instead of trimming an existing one.
- **Do not wrap the callout in `<aside>` or add `role="note"`.** You get a
  complementary landmark or a per-screen-reader announcement in front of
  text that already says the word — noise before meaning, and a landmark
  list polluted with two-sentence entries.
- **Do not add `aria-label` (or a title) to the icon.** The word is printed
  right beside it; a labelled icon announces "warning Warning". The icon is
  decorative by contract, and there is no prop that changes that.
- **Do not invent a fourth variant by recolouring `--blocks-callout-edge`
  alone.** An edge colour is one channel, and the weakest; under forced
  colours it is repainted away entirely. A real variant needs all three
  channels — a drawing and a printed word added in `VARIANTS`, then a
  modifier class — or it is a colour-only callout wearing the kit's markup.
- **Do not pass `label` a maybe-undefined variable without handling the
  empty case.** `label=""` type-checks, and an empty visible label is the
  colour-only box again; the build error exists so this fails at the file
  that set it rather than in a reader's ears.
- **Do not put a heading inside the body as the callout's "title".** Use the
  `label` override. A heading inside an aside creates a phantom document
  section for readers navigating by headings, promising structure the aside
  does not have.
