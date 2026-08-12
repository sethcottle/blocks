---
name: figure
title: Figure
description: A single content image at one of three widths with optional caption, light/dark variants, responsive srcset, and a long-description disclosure — layout shift and alt failures are build errors, not review comments.
category: media
a11y_summary: alt is required or explicitly decorative (contradictions refuse to build), intrinsic dimensions are mandatory so the box is reserved before bytes arrive, and complex images get a real long-description disclosure wired to the image with aria-describedby.
---

## Install

```bash
npx shadcn@latest add @blocks/figure
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/figure/` (`Figure.astro`, `figure.css`,
`guards.ts`) into `src/components/blocks/figure/` and install the package
whose stylesheets it layers into:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order the component sheet relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

Figure has **no behavior module** — it is static, complete as served. The
optional `zoom` flag pairs it with the separately-installed
[lightbox](./lightbox.md) component.

## Usage

Astro/MDX — import explicitly where used:

```mdx
import Figure from "../components/blocks/figure/Figure.astro";

<Figure
  src="/img/dashboard.png"
  alt="The dashboard's overview tab: three headline metrics above one chart."
  width={1600}
  height={1000}
  caption="The overview tab after the redesign."
/>
```

The width tiers, the responsive pair, and a dark variant:

```mdx
<Figure
  src="/img/site-map-light.png"
  srcDark="/img/site-map-dark.png"
  srcset="/img/site-map-light-800.png 800w, /img/site-map-light-1600.png 1600w"
  srcsetDark="/img/site-map-dark-800.png 800w, /img/site-map-dark-1600.png 1600w"
  sizes="(max-width: 46rem) 100vw, 46rem"
  alt="The site's page hierarchy: four sections, each two levels deep."
  width={1600}
  height={900}
  size="wide"
/>
```

A complex image with a long description (real markup — lists, links,
tables — in a disclosure below the figure, associated to the image):

```mdx
<Figure
  src="/img/pipeline.png"
  alt="The build pipeline as a flowchart. Extended description below."
  width={1600}
  height={1200}
  longDescriptionLabel="Extended description"
>
  <div slot="long-description">
    The pipeline has four stages. First, content is parsed…
  </div>
</Figure>
```

A zoomable figure (requires the [lightbox](./lightbox.md) component
rendered once on the page):

```mdx
<Figure src="/img/detail.png" alt="…" width={2400} height={1600} zoom />
```

Hand-written HTML for component-free markdown pages (the classes are the
contract; validate bodies with `assertFigureMarkup(body, file)` from
`guards.ts` in your content loader):

```html
<figure class="blocks-figure is-wide" data-blocks-part="figure" data-zoom>
  <img
    class="blocks-figure__media"
    src="/img/detail.png"
    alt="Describe what the image shows in this context."
    width="2400"
    height="1600"
    loading="lazy"
    decoding="async"
  />
  <figcaption class="blocks-figure__caption">The caption.</figcaption>
</figure>
```

**The container contract** (required only for `size="wide"` / `"bleed"`):

1. Mark the layout element whose content box is the page's widest
   scrollbar-free measure — usually the article shell — with
   `class="blocks-media-container"` (or declare
   `container: blocks-media / inline-size` on it yourself).
2. Place wide/bleed figures at the top level of the flow, direct children
   of the element whose width is the reading measure — breaking out of a
   column only has a defined meaning one level up.

Break either half and the failure is the correct one: the `@container`
rules match nothing and the figure stays at its container's width — still
readable, just not wide. Widths measure in `cqi`, never `vw`, because
`100vw` counts a classic scrollbar and a 100vw bleed scrolls the page
sideways on Windows.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — (required) | The image file. |
| `alt` | `string` | — | Required unless `decorative`. Describe what the image shows in this context, not what the file is. Blank fails the build. |
| `width` / `height` | `number` | — (required) | Intrinsic pixel dimensions, not display sizes. Zero or missing fails the build — they are what reserves the box before bytes arrive. |
| `srcset` | `string` | `undefined` | Responsive candidates. Width descriptors without `sizes` fail the build (the browser would assume 100vw and download the largest file for a column figure). |
| `sizes` | `string` | `undefined` | The rendered-width description that makes `srcset` honest. |
| `srcDark` | `string` | `undefined` | Dark-scheme variant via `<picture>` + `(prefers-color-scheme: dark)`. Must share this figure's intrinsic dimensions. See the note below. |
| `srcsetDark` | `string` | `srcDark` | Responsive candidates for the dark variant. Requires `srcDark` (the dark `<source>` only renders when it exists — passing `srcsetDark` alone fails the build) and follows the same width-descriptors-need-`sizes` rule as `srcset`. |
| `caption` | `string` | `undefined` | The figcaption. Refused together with `decorative` (a caption for an image AT cannot see). |
| `captionDescribes` | `boolean` | `false` | Also wire the caption to the image with `aria-describedby`. Off by default because HTML associates a figcaption by containment; opt in for AT that never folds the caption into the image's description. |
| `size` | `"column" \| "wide" \| "bleed"` | `"column"` | The width tier. Needs the container contract above; any other value fails the build. |
| `span` | `2 \| 3 \| 4` | `undefined` | Tracks to cover as a child of a [gallery](./gallery.md). Any other value fails the build (it would emit a class no grid rule matches). |
| `aspect` | `string` | `undefined` | Crop to one shape (`"4 / 3"`, `"16 / 9"`, `"1"`). Parsed and re-emitted — never passed through — so the style attribute cannot become a CSS injection point. |
| `frame` | `"raised" \| "plain" \| "hairline"` | `"raised"` | The frame preset. `raised` puts a plane behind the pixels so transparent PNGs read as images and a slow load reads as loading. |
| `priority` | `boolean` | `false` | Above the fold: eager + high fetch priority. Correct for at most one image per page. |
| `decorative` | `boolean` | `false` | Renders `alt=""` + `role="presentation"`. Contradictions (with `alt`, `caption`, `zoom`, or a long description) each fail the build with the reason. |
| `zoom` | `boolean` | `false` | Marks the figure `data-zoom` for the lightbox component. Only a mark: without the lightbox (or without JavaScript) the figure is an ordinary figure. Refused with `decorative`. |
| `longDescriptionLabel` | `string` | `"Extended description"` | The visible summary of the long-description disclosure. English default; pass your translation. |
| `class` | `string` | `undefined` | Extra classes for the `<figure>` root. |

Slot: `long-description` — real markup for a complex image's extended
description. Renders a `<details>` below the caption whose body is the
image's `aria-describedby` target. Refused with `decorative`.

**The `srcDark` caveat, stated honestly:** `<source media>` can only
express media queries, so the variant follows `prefers-color-scheme` —
the OS/browser preference, which is also what the kit's default
`color-scheme: light dark` theming follows. A site that **pins** a theme
against the OS preference will still serve the OS's image variant. If
your site pins themes, prefer one image that works on both grounds.

## Anatomy

```text
figure.blocks-figure[.is-wide|.is-bleed][.is-frame-*][.blocks-span-N][data-zoom]   data-blocks-part="figure"
├── img.blocks-figure__media                       data-blocks-part="figure-media"
│     — or, with srcDark —
├── picture.blocks-figure__picture                 data-blocks-part="figure-picture"
│   ├── source[media="(prefers-color-scheme: dark)"]
│   └── img.blocks-figure__media                   data-blocks-part="figure-media"
├── figcaption.blocks-figure__caption              data-blocks-part="figure-caption"      (only with caption)
└── details.blocks-figure__details                 data-blocks-part="figure-details"      (only with the slot)
    ├── summary.blocks-figure__summary             data-blocks-part="figure-summary"
    └── div.blocks-figure__description             data-blocks-part="figure-description"  (aria-describedby target)
```

Everything is served; nothing is hidden or gated — there is no runtime.
When the lightbox enhances a `data-zoom` figure it wraps the
img/picture in its own trigger button; every figure style still applies
because this component selects the image by its own class, never through
child combinators.

## Theming

Component-local knobs (set on the figure, an ancestor, or site-wide):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-figure-margin-block` | `var(--blocks-space-8)` | Block margin around the figure; collapses with consumer flow margins. Set `0` if your flow system owns spacing. Zeroed automatically inside a gallery (the grid gap owns it there). |
| `--blocks-figure-radius` | `var(--blocks-radius-3)` | Image corner rounding (zeroed on bleed — a corner that meets the window's edge is neither). |
| `--blocks-figure-wide` | `var(--blocks-width-wide)` (60rem) | The wide tier's width — the token system's break-out width, always at least the reading column so the tier order (column < wide < bleed) holds. Overriding this per-class is also how you mint a custom tier. |
| `--blocks-figure-gutter` | `var(--blocks-gutter)` | The gutter a bleed breaks across. Match it to your shell's actual gutter. |
| `--blocks-figure-bleed-max` | full container + gutters | Cap the bleed where something occupies the space beside the column (a pinned contents rail): set it at your rail's breakpoint; the `min()` can only ever make the bleed narrower. |
| `--blocks-figure-aspect` | `auto` (set inline by `aspect`) | The crop ratio. Written only through the parse-and-re-emit guard. |

A custom width tier without forking the component:

```css
.my-hero-figure {
  --blocks-figure-wide: 66rem;
}
```

Style by part, not by class:

```css
[data-blocks-part="figure-caption"] {
  font-style: italic;
}
```

Global tokens consumed: `--blocks-bg-raised` (the raised frame plane),
`--blocks-rule` (hairline frame; non-informational, 1.26:1 in both themes —
decorative furniture, so no floor applies), `--blocks-ink-dim` (caption and
description text — measured light 8.45:1 · dark 10.65:1 on ground, AAA at the
small size), `--blocks-ink-2` (the disclosure summary — 14.55:1 / 14.30:1,
AAA), plus spacing/size/radius tokens. All ratios are WCAG 2.x relative
luminance against the kit's default palette, computed rather than estimated,
and restated at the consumption sites in `figure.css`.

**The default raised plane is invisible in light mode**, and that is worth
knowing before you rely on it. shadcn's light theme makes `--background` and
`--card` the same pure white, so raised-on-ground measures 1.00:1 there (dark
keeps the tint at 1.10:1). The plane is what makes a transparent PNG read as an
image rather than as floating fragments, and what gives a slow-loading image a
visible box before its bytes arrive — in light mode neither happens without a
line. `frame="hairline"` is that line, and this component already ships it.

## Accessibility

**The enforcement system is the story.** Every accessibility defect a
content image can ship is a build error with a corrective message naming
the file and printing the fix (conventions §8):

- missing, empty, or whitespace `alt` (unless explicitly `decorative`);
- `decorative` combined with `alt`, `caption`, `zoom`, or a
  long-description slot — four contradictions, each refused with its
  reason;
- zero/missing `width`/`height` (layout shift is structurally impossible:
  the attributes + `block-size: auto` let the browser reserve the box
  before a byte arrives);
- `srcset` width descriptors without `sizes` — and the same rule for
  `srcsetDark`, plus `srcsetDark` without `srcDark` (the dark `<source>`
  would never render, silently dropping the prop);
- typo'd `size`/`frame`/`span` values that would silently render
  defaults.

For component-free markdown, `assertFigureMarkup(body, file, format)`
applies the same rules to hand-written `<img>` HTML (and refuses raw
`<img>`/markdown-image syntax outright in `"mdx"` mode, where the
component exists and literal JSX bypasses it).

**Semantics.** A real `<figure>`; the caption is associated by
containment (the HTML default), with `captionDescribes` as an explicit
`aria-describedby` opt-in for AT that never folds a figcaption into the
image's description — the association is otherwise left native because
doubling it makes some screen readers read the caption twice.

**The long description** is a native `<details>` below the figure whose
body is the image's `aria-describedby` target. Description text is
computed from the accessibility tree even while the disclosure is closed,
so screen readers get it either way; the disclosure is the sighted
reader's route to the same words. Keyboard (Enter/Space), `aria-expanded`,
and find-in-page auto-expand are all the browser's. Alt text should note
that a longer description exists ("Extended description below").

**Keyboard**: nothing to operate except the long-description `<summary>`
(native disclosure semantics) — the figure is content. The summary row
meets the 36px target floor (13px × 1.5 line-height + 16px padding =
35.5px, topped up by `min-block-size: 2.25rem`; arithmetic in
`figure.css`).

**Zoom** adds nothing to this component's tree: `data-zoom` is inert
markup until the lightbox's runtime finds it — see the
[lightbox doc](./lightbox.md) for the trigger's naming contract.

**Print**: the served arrangement, with three paper facts — breakouts
return to the column (a bleed against a screen container has no meaning
on a fixed page), the figure declines to fragment away from its caption,
and the long description prints open.

**Forced colors**: the figure's meaning is carried by image pixels (never
repainted), text (repainted by the palette), and native disclosure
semantics; the hairline frame is pinned to `CanvasText` so a themed
`--blocks-rule` cannot delete it in that mode.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not use `decorative` as "I have not written the alt yet".** It
  removes the image from the accessibility tree; it is only correct when
  the surrounding text already carries everything the image says. The
  guard refuses the contradictory combinations precisely because this
  shortcut is tempting.
- **Do not guess intrinsic dimensions.** Wrong numbers reserve the wrong
  box: the page still shifts when the file decodes, now with a guard
  that believed you. Read the real pixel size off the file.
- **Do not put the alt text's content in the caption (or vice versa).**
  The caption is visible commentary for everyone; the alt is what the
  image shows for readers who cannot see it. Duplicating one into the
  other makes screen readers hear it twice — and `captionDescribes` makes
  that doubling structural.
- **Do not use `srcDark` on a site that pins its theme** against the OS
  preference — the `<picture>` media query follows the OS, and your
  pinned-light users get the dark image. Use one variant that works on
  both grounds instead.
- **Do not nest `wide`/`bleed` figures inside blockquotes, lists, or
  grids.** Breaking out of a column only has a defined meaning at the top
  level of the flow; nested, the width rules produce overflow inside the
  parent instead of a breakout past it.
- **Do not set `priority` on more than one figure per page.** Eager +
  high priority twice delays the one image actually above the fold.
- **Do not restyle the image through child combinators**
  (`.blocks-figure > img`). The kit selects by class so the lightbox can
  wrap the image without a restore rule; a child-combinator override
  silently dies the moment a figure opts into `zoom`.
