---
name: specimens
title: "@blocks-md/specimens"
description: Token-specimen package for a design-system docs site — colour ramps, type scales, and spacing scales rendered from the same custom properties the components paint with, with WCAG ratios, pixel translations, and the spacing grid all derived at build time from the token file the browser reads. Ships three Astro components, a configurable CSS custom-property parser (light-dark() aware), dependency-free WCAG/oklch colour math with the dual-gamut worst-case measurement, and build guards including a drift guard for hand-pasted blocks.
category: package
a11y_summary: Every row is legible without seeing the swatch — resolved value, measured ratio, and the WCAG grade as a word; colour never carries meaning alone (the bar's width is the fact and the width is printed); one theme's facts at a time leave the accessibility tree via display:none rather than a visually-hidden class; the forced-colors block opts only the swatches out of forcing, because there they are the content.
---

## What it is

The package that powers a design-system's own token documentation, and the
kit's answer to a question every design system gets wrong at least once: how
do you document a token without copying it?

You do not copy it.

- Swatches are filled with `var(--blocks-ink)`, so the rectangle on the page
  is the colour the components paint. A parser bug is *visible* — the printed
  hex disagrees with the colour beside it — rather than plausible.
- Type samples are set at `font-size: var(--blocks-fs-prose)`, so a reader
  with a raised root font size sees **their own** scale, and the label says
  its pixel figures are "at a 16px root" rather than claiming to be the truth.
- Spacing bars are `inline-size: var(--blocks-space-4)`, and the value is
  printed beside them.
- Every contrast ratio is recomputed on every build from the same file the
  browser loads.
- Anything that cannot be derived is refused rather than guessed.

That last rule is the one this package was extracted to enforce. The source
system's spacing note ended with a hardcoded sentence — "every step is a whole
number of the 4px grid" — which the audit called "the one hand-written claim
in a system whose whole premise is that claims are derived". It is now the
greatest common divisor of the steps themselves, and when a scale does not sit
on a whole-pixel grid the sentence does not appear at all.

## Install

```bash
pnpm add -D @blocks-md/specimens
```

`@blocks-md/core` is an optional peer dependency: present, it is the default
token file; absent, you pass your own.

## Usage

### Astro (the docs-site path)

Configure the source once, so every page reads the same file with the same
rules — and so the token file becomes a tracked dependency of the pages that
document it:

```ts
// src/token-source.ts
import css from "@blocks-md/core/styles/tokens.css?raw";
import { getTokenSource } from "@blocks-md/specimens";

export const tokenSource = getTokenSource({ css, file: "src/styles/tokens.css" });
```

```astro
---
import ColourRamp from "@blocks-md/specimens/astro/ColourRamp.astro";
import TypeScale from "@blocks-md/specimens/astro/TypeScale.astro";
import SpacingScale from "@blocks-md/specimens/astro/SpacingScale.astro";
import { tokenSource } from "../token-source";
---

<ColourRamp source={tokenSource} group="ink" on="bg-raised" use="text"
  caption="The text ramp, measured on the raised plane." />
<ColourRamp source={tokenSource} group="rule" on="bg-ground" use="non-text" />
<ColourRamp source={tokenSource} tokens={["accent-on"]} on="accent" use="text" />
<TypeScale source={tokenSource} group="fs" face="font-text" lineHeight="lh-normal" />
<SpacingScale source={tokenSource} group="space" />
```

With no source props at all the components read `@blocks-md/core`'s own
`tokens.css` through the exports map — correct whenever your site paints with
kit defaults, and a build error naming what to pass when the package cannot be
resolved.

### Any pipeline (the emitter directly)

```ts
import { getTokenSource, renderSpecimen } from "@blocks-md/specimens";

const source = getTokenSource({ css, file: "tokens.css" });
const html = renderSpecimen(
  { kind: "colour", group: "ink", on: "bg-raised", use: "text" },
  { source },
);
```

The Astro components call exactly this function. There is no second
implementation, which is what makes the next section possible.

### The drift guard

A plain-markdown pipeline has no components, so an author pastes the emitted
block into their document — and a pasted block is a snapshot, the exact thing
this package exists to prevent. So the guard reads the `data-` attributes off
the paste, calls the same emitter, and refuses the build if the two disagree:

```ts
import { assertSpecimenMarkup } from "@blocks-md/specimens";

assertSpecimenMarkup(markdown, "docs/tokens.md", { source });
```

The failure message names the file and the line and carries the current block,
ready to paste. Reindenting is fine (whitespace runs are normalised); losing a
word from a sentence is not. Your own classes on the root survive the round
trip — they are read back off the paste and rendered again — so a class is
never mistaken for drift, including one spelled the kit's way
(`blocks-specimen--wide`).

**Code is blanked before the scan**, so a document that *illustrates* specimen
markup is not read as a stale paste: fenced blocks and inline spans are
skipped, the way every markdown-reading guard in the kit does it. This page's
own Anatomy fence is why. Indented code blocks are not skipped — four-space
indented specimen markup is far more likely to be an over-indented real block
than an example.

## Props

All three components share the source props. Every "name" prop is written
**without** the namespace prefix: `ink`, not `--blocks-ink`.

### Shared

| name | type | default | description |
| --- | --- | --- | --- |
| `source` | `TokenSource` | — | A source built once with `getTokenSource`. Wins over every other form. |
| `css` | `string` | — | The token file's text (a Vite `?raw` import belongs here). |
| `tokensPath` | `string \| URL` | `@blocks-md/core`'s tokens.css | A path to read at build time. |
| `file` | `string` | the path, or `"the token file"` | The display path guard messages and the specimen's note name. |
| `prefix` | `string` | `"--blocks-"` | The token namespace. |
| `scopes` | `ThemeScopeRule[]` | `DEFAULT_SCOPES` | Theme-resolution rules for a cascade that is not the default. |
| `strings` | `Partial<SpecimenStrings>` | English defaults | Every human-readable string in the output. |
| `rootPx` | `number` | `16` | Root font size for the pixel translations in labels only. |
| `labelToken` | `string` | `"ink"` | The ink the card's own labels use, for the painted-card decision. |
| `themes` | `("light" \| "dark")[]` | both | Which themes to state facts for. |
| `caption` | `string` | — | A sentence above the specimen. One paragraph: a blank line in it would end the HTML block, and is refused. |
| `class` | `string` | — | Extra classes on the root. Part of the drift guard's round trip, so they survive a paste. |

### `<ColourRamp>`

| name | type | default | description |
| --- | --- | --- | --- |
| `group` | `string` | — | A token-name prefix. `ink` collects `--blocks-ink`, `--blocks-ink-2`, `--blocks-ink-dim`, `--blocks-ink-faint`, in file order. |
| `tokens` | `string[]` | — | An explicit ordered list instead. Mutually exclusive with `group`. |
| `on` | `string` | `bg-raised` | The plane the swatches sit on and are measured against. |
| `use` | `"text" \| "non-text" \| "decorative"` | `text` | What the ramp is for, which decides the grade. |

### `<TypeScale>`

| name | type | default | description |
| --- | --- | --- | --- |
| `group` | `string` | `fs` | The size family. |
| `face` | `string` | `font-text` | The typeface token each sample is drawn in. |
| `lineHeight` | `string` | `lh-normal` | The line-height token, printed and applied. |
| `sample` | `string` | `"Every letter at its own step"` | The words each step is drawn in. One paragraph, like `caption`. |

### `<SpacingScale>`

| name | type | default | description |
| --- | --- | --- | --- |
| `group` | `string` | `space` | The spacing family. Any family of lengths works. |

## Anatomy

```html
<div class="blocks-specimen blocks-specimen--colour" data-blocks-part="specimen"
     data-specimen="colour" data-group="ink" data-on="bg-raised" data-use="text"
     style="background-color: var(--blocks-bg-raised)">
  <p class="blocks-specimen__caption" data-blocks-part="specimen-caption">…</p>
  <p class="blocks-specimen__head" data-blocks-part="specimen-head">
    Colour tokens,
    <span class="blocks-specimen__theme" data-blocks-part="specimen-theme"
          data-blocks-theme-note="light">light theme</span><span
          class="blocks-specimen__theme" data-blocks-part="specimen-theme"
          data-blocks-theme-note="dark">dark theme</span>,
    on <code>--blocks-bg-raised</code>.
  </p>
  <ul class="blocks-specimen__rows" role="list" data-blocks-part="specimen-rows">
    <li class="blocks-specimen__row blocks-specimen-swatch" data-blocks-part="specimen-row">
      <p class="blocks-specimen-swatch__id" data-blocks-part="specimen-swatch-id">
        <span class="blocks-specimen-swatch__tile" data-blocks-part="specimen-swatch-tile"
              aria-hidden="true" style="background-color: var(--blocks-bg-raised)">
          <span class="blocks-specimen-swatch__fill" data-blocks-part="specimen-swatch-fill"
                style="background-color: var(--blocks-ink)"></span>
        </span><code>--blocks-ink</code>
      </p>
      <p class="blocks-specimen-swatch__facts-line" data-blocks-part="specimen-swatch-facts-line">
        <span class="blocks-specimen-swatch__facts" data-blocks-part="specimen-swatch-facts"
              data-blocks-theme-note="light">…</span><span
              class="blocks-specimen-swatch__facts" data-blocks-part="specimen-swatch-facts"
              data-blocks-theme-note="dark">…</span>
      </p>
    </li>
  </ul>
  <p class="blocks-specimen__note" data-blocks-part="specimen-note">…</p>
</div>
```

The type and spacing blocks are the same frame with
`.blocks-specimen-step` (`__sample`, `__facts`) and `.blocks-specimen-bar`
(`__id`, `__track`, `__fill`) rows.

**Two nested rectangles, and the outer one is the surface.** The tile is the
plane the ratio was measured against and the fill inside it is the token, so
the pair the number describes is the pair on screen. When the plane is also
the card's background — the usual case — the surround is invisible and the row
reads as one chip. It becomes visible for the case that needs it: a foreground
measured against a *fill* rather than a surface (`on="accent"`), where the card
cannot take the plane without its own labels dropping below 4.5:1. That
condition is **measured, in every theme**, not assumed.

## Theming

| token | default | what it controls |
| --- | --- | --- |
| `--blocks-specimen-margin-block` | `--blocks-space-8` | The block's outer rhythm. The kit cannot name your flow system, so this is the seam. |
| `--blocks-specimen-swatch-edge` | `--blocks-ink-faint` | The swatch's boundary colour. Re-measure if you change it. |
| `--blocks-specimen-swatch-inline-size` | `2.5rem` | Swatch width. |
| `--blocks-specimen-swatch-block-size` | `1.5rem` | Swatch height. |

Everything else is the kit's ordinary token vocabulary. Style by part:

```css
[data-blocks-part="specimen-note"] { font-style: italic; }
```

The stylesheet is decoupled from any prose system — no `.prose` selector
anywhere, and the list reset is restated at class specificity rather than
inherited from `base.css`, because core's reset is deliberately
zero-specificity and a consumer's own `ul { padding-inline-start: 2em }` beats
it.

## Accessibility

**Every row is legible without seeing the swatch.** The resolved value, the
measured ratio, and the WCAG grade as a *word* ("AAA", "below 3:1",
"decorative, exempt") are document text in the row. The head is a real
sentence with real commas, so it reads the same aloud as on screen.

**Nothing carries meaning by colour alone** (WCAG 1.4.1). The spacing bar's
accent fill signals nothing — its width is the fact, and the width is printed
beside it. A zero step renders as a real row (zero-width bar, a rule marking
where zero is, and a printed `0`) instead of a blank line that reads as a
rendering failure.

**The swatch boundary is held to WCAG 1.4.11.** `--blocks-ink-faint` rather
than `--blocks-rule`, because `--blocks-rule` on the raised plane is 1.26:1 /
1.14:1 and a swatch of it would lose its own edge. Measured against every
plane a card can take, on the kit's default palette (light / dark): raised
4.95 / 6.94, ground 4.95 / 7.66, row 4.54 / 5.86 — all above 3:1. **On the
accent plane it clears 3:1 in light and not in dark** (3.62 / 2.05), and is
legible from the inside in both (4.74 / 6.94 against the `--blocks-accent-on`
fill it surrounds); that is also the one case where the boundary carries
nothing, because fill and tile are 17.18:1 / 14.23:1 apart and cannot be
confused for one another. The source system made a blanket claim that did not
hold on the accent plane; this package states the per-plane figure at the
consumption site in `specimen.css` instead.

The dark figure moved the wrong way with the neutral palette and it is
recorded rather than papered over: the kit's default `--blocks-accent` is
shadcn's `--primary`, which in dark is a near-white `#e5e5e5`, so a
`--blocks-ink-faint` edge on it is a light grey on a lighter grey. The edge is
not what identifies the swatch — the resolved value, the ratio and the grade
are all printed as document text in the row (above) — so nothing is carried by
that boundary alone.

**Themes: both in the document, one displayed.** `display: none` rather than a
visually-hidden class, so the inactive half leaves the accessibility tree and
find-in-page too — a screen reader hears one value for a token, and a search
for a hex finds the swatch that is on screen.

Two documented caveats:

1. **The mechanism is CSS-dependent.** With stylesheets off, or in a reader
   mode that strips `display: none`, both values are announced back to back.
2. **CSS cannot select a computed `color-scheme`.** The kit's own theme switch
   is `color-scheme` (DECISIONS #3), and `light-dark()` follows it — so the
   *swatches* always paint correctly. The *printed* half follows the OS
   preference, which is the kit default (`color-scheme: light dark`). A site
   that pins a theme against the OS marks the pinned scope with
   `data-blocks-specimen-theme="light" | "dark"`, and the specimen's prose
   follows. That attribute is not a second theming mechanism and changes no
   colour: it names which of two build-time facts to print.

**Both caveats dissolve with `themes={["dark"]}`**, which states one theme
unconditionally, emits no theme-note markup, and depends on no CSS at all.
That is the recommended arrangement for a docs page that pins a theme.

**Forced colors.** The swatch tile and fill are the only elements that opt out
(`forced-color-adjust: none`) — the same reading the platform already applies
to images, because there the colour *is* the content and a colour specimen
showing no colours has nothing to say. The spacing bar does **not** opt out:
its colour carries nothing, so it is repainted `CanvasText` and stays exactly
as informative. Text, rules, and the card border all take the forced palette.

**Print.** Nothing is hidden by enhancement, so there is nothing to restore.
Rows avoid breaking across pages, and the three colour-bearing elements ask
for `print-color-adjust: exact` — a ramp whose swatches print as white
rectangles beside a column of hexes has lost its subject.

**Zero JavaScript.** There is no behavior module, no `data-blocks-ready` gate,
and nothing in the CSS conditional on one.

### Build guards

| guard | refuses |
| --- | --- |
| `assertColourRamp` | no group and no tokens; both; `tokens={[]}`; a blank group or token name; a blank caption; a caption containing a blank line |
| `assertTypeScale` | a blank sample — the sample *is* the specimen; a sample containing a blank line |
| `assertThemes` | an unknown theme name, a repeated one, an empty list |
| `readColour` | alpha, `color-mix()`, relative colour syntax, `transparent`, `currentColor`, anything whose contrast is unknowable statically |
| the token source | a file that parsed to nothing; a missing token; an empty group; a `var()` cycle; a malformed `light-dark()` |
| `renderSpecimen` | a token whose name cannot be safely written into a `style` attribute; a size, line height, face, or spacing step that differs between themes; a group that resolves to different tokens per theme; a caption or sample containing a blank line, which would end the HTML block in Markdown |
| `assertSpecimenMarkup` | a pasted block whose derived values have moved |

### Support matrix

| combination | result | date |
| --- | --- | --- |
| NVDA + Firefox (Windows) | not yet verified | — |
| JAWS + Chrome (Windows) | not yet verified | — |
| VoiceOver + Safari (macOS) | not yet verified | — |
| TalkBack + Chrome (Android) | not yet verified | — |

## The dual-gamut measurement

conventions §2 and DECISIONS #3 both require it: when a colour leaves sRGB,
compute the CSS Color 4 §13 chroma-reduction map **and** the per-channel
clamp, and publish the **lower** ratio. Both behaviours ship in browsers
today, so a single measurement is a claim about one engine dressed up as a
fact about the palette.

`colour.ts` does both and reports the minimum across every candidate pair,
flagging the row "worst of two gamut results" when they disagree by more than
0.005.

### Verification against tokens.css, and the §13 disagreement (now closed)

Every ratio recorded in `@blocks-md/core/src/styles/tokens.css` was recomputed
with this package's `colour.ts`, and they agree to the hundredth under
round-to-nearest — the ink ramp, the accent and accent-on pairs, the focus
ring, the rules and leaders, the selection pair, and the per-instance
accent-scope pins. `test/tokens-css.test.ts` parses 36 of those claims **out of
the comments themselves** and re-derives each, so the file and the arithmetic
keep checking each other on every test run. It additionally asserts the bridge
shape, the focus-ring deviation, and the 4.5:1 floor across all four inks × all
three planes × both themes.

**The gamut-mapping worked example used to disagree with tokens.css. It no
longer does, and here is the arithmetic that closed it.** The example is
`oklch(0.72 0.3 293)` measured against the kit's dark raised plane. Two things
were wrong at once: tokens.css was measuring against the *old* dark raised
plane `#17171a`, and it quoted the plain-chroma-reduction hex rather than the
§13 one. Both are corrected, and the plane is now `#171717`:

| method | hex | ratio on `#171717` |
| --- | --- | --- |
| per-channel clamp (what engines ship) | `#B466FF` | 5.37:1 |
| **CSS Color 4 §13, with its JND clause** (this package, and now tokens.css) | `#AB89FF` | **6.62:1** |
| plain chroma reduction, no JND early exit | `#AA8EFF` | 6.85:1 |
| the value tokens.css used to quote | `#AA8DFF` | 6.80:1 |

The old quoted hex was the plain-chroma-reduction answer (to within one 8-bit
step of its exact limit, `C ≈ 0.161`), not the §13 answer: §13's
just-noticeable-difference clause stops the bisection earlier, at a more
chromatic *clipped* colour. `colour.ts` implements the clause, so it publishes
what the clause produces, and tokens.css now quotes the same pair of hexes.

**Nothing published moved either way, which is why this was only ever
informational.** The clamp is the lower of the two candidates under every
reading, so the number a specimen prints for this value is 5.37:1 regardless of
which map you believe; the disagreement lived entirely in the `best` half,
which the specimen never publishes as a ratio.

One more note, and it is no longer a gap: the accent-scope comment in
tokens.css names its theme now — `#D83933` is 3.89:1 on the **dark** raised
plane `#171717`, and 4.61:1 on the light one, which is pure white on the kit's
default palette.

### Rounding

Ratios print round-to-nearest at two decimals — the kit's existing written
record, and the form every ratio comment in tokens.css uses — **except** that rounding may never
carry a value up across a WCAG threshold it does not meet. A pair measured at
4.4996 prints `4.49:1`, because a number a reader checks against 4.5 has to be
safe to check, and the grade beside it (derived from the unrounded value)
already says the pair does not clear AA.

## Anti-patterns

- **Do not restyle a swatch's fill, a sample's size, or a bar's width.** They
  come from inline `var()` and they *are* the specimen. A `background-color`
  rule on `.blocks-specimen-swatch__fill` replaces the subject with an opinion
  of it, and reintroduces exactly the rule that can fall behind the palette.
- **Do not add a hand-written sentence a specimen could have derived.** That
  is the "4px grid" bug, and it is how drift comes back.
- **Do not hand-edit an emitted block.** It is machine output; the drift guard
  re-derives it.
- **Do not point a specimen at a file the site does not load.** A number that
  is derived from the wrong file is worse than no number, because it looks
  derived. There is deliberately no "find a token file" heuristic in the
  package.
- **Do not grade a divider as `text`.** `use` is the one input that cannot be
  derived; miss it and the specimen reports a failure the token was never
  asked to pass, or (worse, in the other direction) grades body text as
  exempt.
- **Do not use both `group` and `tokens`.** It refuses to build: the two
  answer the same question differently, and only `group` keeps pace with the
  token file on its own.
- **Do not write a caption or a sample as two paragraphs.** It refuses to
  build. A specimen is one HTML block in a Markdown document, and CommonMark
  ends an HTML block at the first blank line — everything after it would be
  parsed as Markdown again, wrapping half the block in stray paragraphs. The
  guard refuses rather than silently reflowing your sentence.
- **Do not put two contradictory theme signals on one page.** Pin with
  `color-scheme`; if you pin against the OS, mark the scope with
  `data-blocks-specimen-theme` so the printed half agrees with the painted
  half.
