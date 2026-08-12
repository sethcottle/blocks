---
name: gallery
title: Gallery
description: A row or grid of images as one figure — equal columns, weighted ratios, and child spans in one small vocabulary, with wrapper semantics that are only as strong as the name you gave the group.
category: media
a11y_summary: Conditional wrapper semantics (figure with a caption, named group with a visually-hidden-text label, plain div otherwise) so an unnamed group never announces as "group"; every style-bound prop is parsed and re-emitted so the style attribute cannot become an injection point; DOM reading order is never reordered visually.
---

## Install

```bash
npx shadcn@latest add @blocks/gallery
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/gallery/` (`Gallery.astro`, `gallery.css`,
`guards.ts`) into `src/components/blocks/gallery/` and install the package
whose stylesheets it layers into:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site:

```css
@import "@blocks-md/core/styles/blocks.css";
```

Gallery has **no behavior module** — it is layout, complete as served.
Members are usually [figure](./figure.md) components; the
gallery-to-lightbox set flow needs only the [lightbox](./lightbox.md)
component on the page.

## Usage

Every multi-image shape comes from two properties of the group and one of
a child — `cols` (equal tracks), `ratio` (weighted tracks), and `span` on
a member `<Figure>`:

```mdx
import Gallery from "../components/blocks/gallery/Gallery.astro";
import Figure from "../components/blocks/figure/Figure.astro";

{/* 2-up. Four children at cols={2} is the 2×2. */}
<Gallery caption="The onboarding flow, before and after.">
  <Figure src="/img/a.png" alt="…" width={1200} height={800} />
  <Figure src="/img/b.png" alt="…" width={1200} height={800} />
</Gallery>

{/* Two thirds + one third. */}
<Gallery ratio="2 1" label="Two views of the settings screen">
  <Figure src="/img/wide.png" alt="…" width={1600} height={900} />
  <Figure src="/img/tall.png" alt="…" width={800} height={900} />
</Gallery>

{/* A hero above a row of thumbnails: span. */}
<Gallery cols={3}>
  <Figure src="/img/hero.png" alt="…" width={2400} height={1000} span={3} />
  <Figure src="/img/t1.png" alt="…" width={800} height={600} />
  <Figure src="/img/t2.png" alt="…" width={800} height={600} />
  <Figure src="/img/t3.png" alt="…" width={800} height={600} />
</Gallery>
```

Quilt/mosaic shapes are the same vocabulary composed — weighted tracks
plus spans (spans clamp to the grid, so moving a figure between grids
cannot break rows; and the grid places children in source order, so the
visual order never lies to AT):

```mdx
<Gallery ratio="1 1 1" aspect="1" caption="Process photos.">
  <Figure src="/img/p1.jpg" alt="…" width={1200} height={1200} span={2} />
  <Figure src="/img/p2.jpg" alt="…" width={1200} height={1200} />
  <Figure src="/img/p3.jpg" alt="…" width={1200} height={1200} />
  <Figure src="/img/p4.jpg" alt="…" width={1200} height={1200} span={2} />
</Gallery>
```

**A span claims its rows, but only when `aspect` is set.** At a shared
shape a member two tracks wide is also two tracks tall, so it takes two
grid rows and the single-track members stack beside it and tile flush. The
arithmetic is exact rather than tuned: `n` tracks of width `w` with gap `g`
measure `n * w + (n - 1) * g` across, and `n` rows of height `w` with the
same gaps measure the same down.

Without `aspect` there are no row spans, and that is deliberate. Every
member keeps the shape it was made in, so the row is as tall as its tallest
member and shorter ones leave space beneath — the ragged bottom edge is the
price of not cutting anything off. If that space bothers you, the fix is
`aspect` (every member crops to one shape and the grid tiles), not a packing
mode: nothing in this component reorders members to fill holes, because the
visual order and the order assistive technology reads are the same order,
always. A hole where the count genuinely does not tile — four members at
2 + 1 + 1 + 2 leave one cell — wants another image or a different span.

A zoomable set — click any member to open the [lightbox](./lightbox.md)
within the gallery's set, with prev/next:

```mdx
<Gallery cols={3} caption="The kitchen, staged.">
  <Figure src="/img/k1.jpg" alt="…" width={1600} height={1067} zoom />
  <Figure src="/img/k2.jpg" alt="…" width={1600} height={1067} zoom />
  <Figure src="/img/k3.jpg" alt="…" width={1600} height={1067} zoom />
</Gallery>
<Lightbox />
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup (named crops as classes; ratio needs the component or your own
validated inline property). This is the canonical copy block — copy it
whole; the guard below refuses a trimmed one:

```html
<div class="blocks-gallery blocks-gallery--3 is-wide crop-4x3" data-blocks-part="gallery">
  <figure class="blocks-figure">…</figure>
  <figure class="blocks-figure">…</figure>
  <figure class="blocks-figure">…</figure>
</div>
```

A captioned group is a real `<figure>` with the caption inside it; a named
group is a `<div role="group">` whose name is a visually hidden span the
wrapper points at with `aria-labelledby`. Never both — the caption already
names the group for everyone.

Wire the hand-written path into your build so a gallery that lost its
semantics refuses to build (see Accessibility → build guards):

```ts
import { assertGalleryMarkup } from '@/components/blocks/gallery/guards';
import { assertFigureMarkup } from '@/components/blocks/figure/guards';

// wherever you load content, e.g. per collection entry:
const file = `src/content/posts/${entry.id}.md`;
assertGalleryMarkup(entry.body, file);
assertFigureMarkup(entry.body, file); // the members are figures, and they own their own rules
```

Width tiers (`size`) share the figure's container contract — see
[figure](./figure.md): mark your shell with `blocks-media-container`, keep
wide/bleed galleries at the top level of the flow.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `cols` | `2 \| 3 \| 4` | `2` | Equal tracks. Ignored when `ratio` is set. Four children at `cols={2}` is the 2×2. Any other number fails the build. |
| `ratio` | `string` | `undefined` | Unequal tracks as plain weights: `"2 1"` is two thirds then one third. Parsed and re-emitted (`minmax(0, Nfr)` per track); malformed values fail the build. |
| `size` | `"column" \| "wide" \| "bleed"` | `"wide"` | The width tier — wide by default, unlike Figure: three images at 65ch are three thumbnails. Any other value fails the build. |
| `aspect` | `string` | `undefined` | Crops every image in the group to one shape (`"4 / 3"`, `"1"`). On the group, not per image, so a row can never be half cropped. Parsed and re-emitted. |
| `caption` | `string` | `undefined` | Describes the whole group; renders the wrapper as a real `<figure>`. Blank fails the build. |
| `label` | `string` | `undefined` | An accessible name for a group with no visible caption; renders `role="group"` named by visually-hidden document text. Blank fails the build; combined with `caption` fails the build (two names can disagree). |
| `class` | `string` | `undefined` | Extra classes for the wrapper. |

Member prop: `span={2|3|4}` on a child `<Figure>` covers that many
tracks (clamped to the grid's own width).

## Anatomy

The wrapper is conditional — that is the component's semantic core:

```text
with caption      figure.blocks-gallery                       data-blocks-part="gallery"
                  ├── (members, in source order)
                  └── figcaption.blocks-gallery__caption      data-blocks-part="gallery-caption"

with label        div.blocks-gallery[role=group][aria-labelledby]
                  ├── span.blocks-visually-hidden#…-label     (the name, as document text)
                  └── (members)

with neither      div.blocks-gallery
                  └── (members)
```

Modifier classes: `blocks-gallery--2|3|4` (the track count — emitted for
`ratio` grids too, so the span clamps and the narrow-screen steps apply
to every grid; a ratio's inline track list beats the class's own, and
ratios wider than four tracks wear `--4`), `is-wide` / `is-bleed` (width
tiers), `crop-1x1|4x3|3x2|16x9` (named crops for hand-written markup).
Member spans: `blocks-span-2|3|4` (emitted by `<Figure span>`; scoped to
gallery children so they cannot mean anything elsewhere).

The `.blocks-gallery` class is also the **set contract** for the
lightbox: its runtime gathers prev/next members from the nearest
`.blocks-gallery` ancestor of an opened figure. Renaming the class breaks
the set flow.

## Theming

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-gallery-gap` | `var(--blocks-space-4)` | The grid gap (both axes). |
| `--blocks-gallery-margin-block` | `var(--blocks-space-8)` | Block margin around the group; collapses with consumer flow margins. |
| `--blocks-gallery-cols` | two equal tracks | The track list. Written by `cols`/`ratio`; setting it yourself bypasses the parse guard — write full `minmax(0, Nfr)` tracks. |
| `--blocks-gallery-aspect` | member's own, else `auto` | The group crop. Falls through to a member figure's `--blocks-figure-aspect` at the consumption site, so a group without a crop never erases a member's. |
| `--blocks-figure-wide` / `--blocks-figure-gutter` / `--blocks-figure-bleed-max` | see [figure](./figure.md) | The width tiers are shared knobs — one setting themes both components. |

Style by part:

```css
[data-blocks-part="gallery-caption"] {
  text-align: end;
}
```

Global tokens consumed: `--blocks-ink-dim` (group caption — measured
light 8.45:1 · dark 10.65:1 on ground against the kit's default palette, AAA
at the small size), spacing and measure tokens. Ratios are WCAG 2.x relative
luminance, computed rather than estimated, and restated at the consumption
sites in `gallery.css`.

## Accessibility

**Honest wrapper semantics.** A group of images is not a list of
decorations, so the wrapper is real: a `<figure>` when there is a
figcaption to put in it, a `role="group"` when there is a name, a plain
`<div>` otherwise — an unnamed `role="group"` announces the word "group"
and nothing else, which is noise, and this component makes that state
unrepresentable. The `label` renders as visually-hidden **document text**
referenced by `aria-labelledby`, not an `aria-label` (conventions §5:
text survives machine translation); blank names and double names
(caption + label) are build errors.

**Reading order is layout order, always.** The grid places children in
source order; no preset — including spans and quilts — may reorder
visually what AT reads linearly. There is deliberately no mechanism for
visual reordering.

**Image-level accessibility is delegated** to the members, which is where
it belongs: `<Figure>` children carry the kit's enforced alt/dimension
contracts. The gallery adds no roles, no labels, and no tab stops to
them.

**Injection guards** (conventions §8): `ratio` and `aspect` end up inside
a `style` attribute, and a custom property is substituted into
declarations as raw tokens — so both are parsed as numbers and re-emitted
(`parseRatio`/`parseAspect`); nothing an author passes reaches the style
attribute. Malformed values are build errors naming the value and the
fix.

**On the hand-written path**, `assertGalleryMarkup(body, file)` refuses what
`assertWrapper` refuses, read out of the markup: a `<figure>` with no
`<figcaption>` (or an empty one), a `<figcaption>` outside a figure, a
`role="group"` with no name, a name pointing at an id that is not in the
document or carries no text, a name on a wrapper with no role, and caption
and label together. It also refuses the modifier vocabulary this path
substitutes for props — a missing or unmatched `blocks-gallery--N`, an
unknown `is-*` tier, an unknown `crop-*` — because a typo there matches no
rule in `gallery.css` and renders the default while reading as though it
had asked for something. Member rules stay with the members:
`assertFigureMarkup` owns alt, dimensions, and `loading`, and running both
over the same body is the whole contract.

**Narrow screens**: 4-up steps to two columns at 46rem and everything to
one column at 34rem, where the crop also releases (one image per row
means the crop is no longer holding a row together, and the only thing it
is still doing is cutting the picture).

**Keyboard**: nothing to operate — the gallery is layout. Members bring
their own semantics (and, with `zoom`, the lightbox's trigger).

**Print**: the served arrangement; breakouts return to the column and the
group declines to fragment away from its caption.

**Forced colors**: verified no-op — states are carried by grid geometry
(never repainted), image pixels (never repainted), and caption text
(repainted by the palette); the caption is pinned to `CanvasText` so a
consumer theme cannot detach it from the forced palette.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not name a group that has a caption** (`caption` + `label`). The
  caption already names it for everyone; a second name could only agree
  (redundant) or disagree (worse). The guard refuses the pair.
- **Do not add `role="group"` (or a label) to every gallery by
  default.** Most rows of images need no group announcement at all — the
  conditional wrapper exists because "figure > named group > nothing" is
  a decision about THIS group, not a default to maximise.
- **Do not bypass the parsers by writing `--blocks-gallery-cols` from
  author-supplied strings.** The parse-and-re-emit guard is the injection
  boundary; inline styles built from raw input reopen it.
- **Do not use CSS `order` (or a reordering preset) on members.** The
  visual order would lie to screen readers and keyboard users, whose
  sequence is the DOM's. Reorder the source instead.
- **Do not crop per-member to fake a group crop.** `aspect` lives on the
  group precisely so a row cannot end up half cropped; per-figure
  `aspect` inside a gallery is for the member that genuinely differs.
- **Do not put text content inside the gallery besides the caption.** The
  grid will lay it into a track as if it were an image; commentary
  belongs in the prose around the group or in member captions.
