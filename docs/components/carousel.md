---
name: carousel
title: Carousel
description: An image set shown one at a time, chosen from a thumbnail strip, a dot row, or ridden directly as a filmstrip — tablist semantics with manual activation, no autoplay ever, and a no-JS state that is a plain figure list.
category: media
a11y_summary: The picker is a real tablist with manual activation (arrowing moves focus without swapping the image), step buttons use aria-disabled so focus is never dropped at the ends, announcements go through one debounced polite live region, and the served document is a complete vertical figure list.
---

## Install

```bash
npx shadcn@latest add @blocks/carousel
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/carousel/` (`Carousel.astro`,
`carousel.css`, `guards.ts`) into `src/components/blocks/carousel/` and
install the behavior package the skin imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order the component sheet relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

**It never advances on its own.** There is no timer, no autoplay option, and
no wheel hijack, in any variant — kit-wide policy (WCAG 2.2.2). The reader
moves it or it does not move.

Astro/MDX — the default thumbnail-strip layout:

```mdx
import Carousel from "../components/blocks/carousel/Carousel.astro";

<Carousel
  label="Screens from the onboarding flow"
  slides={[
    {
      src: "/img/onboarding-1.png",
      alt: "The welcome screen: one sentence and a single continue button.",
      width: 1600,
      height: 1000,
      caption: "Step 1 — nothing to configure yet.",
      label: "Welcome",
      thumb: "/img/onboarding-1-thumb.png",
      thumbWidth: 320,
      thumbHeight: 200,
    },
    {
      src: "/img/onboarding-2.png",
      alt: "The workspace picker with three suggested templates.",
      width: 1600,
      height: 1000,
      caption: "Step 2 — templates instead of a blank page.",
      label: "Templates",
      thumb: "/img/onboarding-2-thumb.png",
      thumbWidth: 320,
      thumbHeight: 200,
    },
  ]}
/>
```

Dots (small sets; each dot is still a fully named tab), starting on the
second image:

```mdx
<Carousel variant="dots" start={2} label="The three empty states" slides={[…]} />
```

Filmstrip (no stage — the figures themselves ride a focusable native
scroller, gear-shelf mechanics):

```mdx
<Carousel variant="filmstrip" aspect="1" label="Workbench photos" slides={[…]} />
```

Hand-written HTML for component-free markdown pages (thumbnails variant,
abbreviated to two slides; the page template must also import the runtime
once — `<script>import "@blocks-md/core/behaviors/carousel";</script>`):

```html
<blocks-carousel class="blocks-carousel" role="group" aria-labelledby="c1-label"
  variant="thumbnails" style="--blocks-carousel-aspect: 3 / 2;">
  <span class="blocks-visually-hidden" id="c1-label">Screens from the onboarding flow</span>

  <div class="blocks-carousel__frame">
    <div class="blocks-carousel__stage">
      <figure class="blocks-carousel__slide" id="c1-slide-1">
        <img class="blocks-carousel__media" src="/img/a.png"
          alt="Describe this image." width="1600" height="1000" loading="lazy" />
        <figcaption class="blocks-carousel__caption">First caption.</figcaption>
      </figure>
      <figure class="blocks-carousel__slide" id="c1-slide-2">
        <img class="blocks-carousel__media" src="/img/b.png"
          alt="Describe this image." width="1600" height="1000" loading="lazy" />
      </figure>
    </div>
  </div>

  <div class="blocks-carousel__controls" hidden>
    <div class="blocks-carousel__head">
      <p class="blocks-carousel__count blocks-tabular" aria-hidden="true">1 / 2</p>
      <div class="blocks-carousel__nav">
        <button class="blocks-carousel__step" type="button" aria-disabled="true" data-step="-1">
          <svg class="blocks-carousel__caret blocks-carousel__caret--back" viewBox="0 0 16 16"
            fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"
            stroke-linejoin="round" aria-hidden="true"><polyline points="6 3, 11 8, 6 13" /></svg>
          <span class="blocks-visually-hidden">Previous image</span>
        </button>
        <button class="blocks-carousel__step" type="button" aria-disabled="false" data-step="1">
          <svg class="blocks-carousel__caret" viewBox="0 0 16 16" fill="none"
            stroke="currentColor" stroke-width="2.5" stroke-linecap="round"
            stroke-linejoin="round" aria-hidden="true"><polyline points="6 3, 11 8, 6 13" /></svg>
          <span class="blocks-visually-hidden">Next image</span>
        </button>
      </div>
    </div>
    <div class="blocks-carousel__strip">
      <span class="blocks-visually-hidden" id="c1-strip-label">Choose an image</span>
      <div class="blocks-carousel__viewport">
        <div class="blocks-carousel__track" role="tablist" aria-labelledby="c1-strip-label">
          <button class="blocks-carousel__thumb" type="button" role="tab" id="c1-tab-1"
            aria-selected="true" aria-controls="c1-slide-1" tabindex="0">
            <img class="blocks-carousel__thumb-media" src="/img/a-thumb.png" alt=""
              role="presentation" width="320" height="200" loading="lazy" />
            <span class="blocks-visually-hidden">First image's name</span>
          </button>
          <button class="blocks-carousel__thumb" type="button" role="tab" id="c1-tab-2"
            aria-selected="false" aria-controls="c1-slide-2" tabindex="-1">
            <img class="blocks-carousel__thumb-media" src="/img/b-thumb.png" alt=""
              role="presentation" width="320" height="200" loading="lazy" />
            <span class="blocks-visually-hidden">Second image's name</span>
          </button>
        </div>
      </div>
    </div>
  </div>

  <p class="blocks-visually-hidden blocks-carousel__status" aria-live="polite"></p>
</blocks-carousel>
```

The filmstrip's hand-written form is the same tree without the picker: the
root, the set's name span, an operating-hint span, the frame and the stage.
Two rules that are easy to get wrong by hand, both of them things the runtime
undoes if you do them itself:

```html
<blocks-carousel class="blocks-carousel" role="group" aria-labelledby="c2-label"
  variant="filmstrip" style="--blocks-carousel-aspect: 3 / 2;">
  <span class="blocks-visually-hidden" id="c2-label">Workbench photos</span>

  <!-- SERVED `hidden`. Without the script the stage is a vertical figure
       list that scrolls nowhere and holds no tab stop, so this sentence is
       false; the runtime un-hides it only while the strip both exists and
       overflows, and re-hides it on disconnect. -->
  <span class="blocks-visually-hidden blocks-carousel__hint" id="c2-hint" hidden>
    Horizontally scrollable. While the strip is focused, the arrow keys scroll it;
    Home and End jump to its ends.
  </span>

  <div class="blocks-carousel__frame">
    <!-- NO role, NO aria-labelledby, NO tabindex here. The runtime hands the
         root's naming to the stage for exactly as long as the stage is a tab
         stop, and hands it back when it stops being one. Writing them here
         would nest a second group with the same name inside the first. -->
    <div class="blocks-carousel__stage">…figures…</div>
  </div>

  <div class="blocks-carousel__controls" hidden>…two disabled aria-hidden steps…</div>
</blocks-carousel>
```

No JavaScript, script blocked, script still in flight, print: the reader
gets the served document — every image, in order, as a plain vertical figure
list with its captions. Nothing about it is degraded. The controls render
with the `hidden` attribute (out of layout and the accessibility tree — a
picker that picks nothing must not be offered), `role="tabpanel"` is
deliberately absent from served HTML (an orphan tab panel announces "tab
panel" beside tabs that do not exist), the filmstrip's operating hint is
served `hidden` because it describes keys that scroll nothing until the
runtime attaches, and all three are changed only when the runtime attaches
and sets `data-blocks-ready` — the only attribute the stylesheet rearranges
under.

## Props

`<Carousel>`:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `slides` | `CarouselSlide[]` | — (required) | The set, in order. At least two — one image is a figure, not a set (build-guarded). |
| `label` | `string` | — (required) | The set's accessible name ("Screens from the onboarding flow"). Rendered as visually hidden document text. Blank fails the build. |
| `variant` | `"thumbnails" \| "dots" \| "filmstrip"` | `"thumbnails"` | The layout. Every variant keeps the full accessible-name graph; an unrecognized value fails the build. |
| `start` | `number` | `1` | Which image shows first, counting from 1. Outside `1..slides.length` fails the build. Ignored by the filmstrip. |
| `wrap` | `boolean` | `false` | Join the ends: Previous on the first image goes to the last, Next on the last returns to the first, and neither step button ever takes the refusal state. Off by default — see below. Not autoplay. Ignored by the filmstrip. |
| `aspect` | `string` | `"3 / 2"` | The miniatures' uniform shape (thumbnail strip and filmstrip figures): `"4 / 3"`, `"16 / 9"`, `"1"`. Parsed and re-emitted, never passed through (injection guard). |
| `priority` | `boolean` | `false` | Loads the starting slide eagerly at high priority. Correct for at most one image per page. |
| `strings` | `Partial<CarouselStrings>` | English | Overrides for every human-readable string. See below. |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-carousel>` root. |

`CarouselSlide`:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — (required) | The large image. |
| `alt` | `string` | — (required) | **No decorative escape**; blank fails the build. Spoken when the slide is chosen (if it has no caption) and read when focus lands on the slide. |
| `width` / `height` | `number` | — (required) | Intrinsic pixel dimensions of `src`. Zero or missing fails the build. |
| `caption` | `string` | `undefined` | Shown under the large image; preferred over `alt` in the live-region announcement. Present-but-blank fails the build. |
| `label` | `string` | `caption`, then `alt` | The slide's short name in the picker — a picker reads better as "Dashboard" than as the description of the dashboard. Present-but-blank fails the build (a blank would name a tab with nothing). |
| `thumb` | `string` | `src` | A smaller file for the strip. Strongly recommended: without it every thumbnail is a full-size download. |
| `thumbWidth` / `thumbHeight` | `number` | — | Required whenever `thumb` is set (build-guarded): a wrong thumbnail box moves every thumbnail after it. |

Strings surface (`CarouselStrings` — every entry overridable via the
`strings` prop, the `strings` JSON attribute, or the element property; flat
`{placeholder}` templates so grammar survives translation, never
concatenation):

| Key | English default | Notes |
| --- | --- | --- |
| `status` | `Image {index} of {total}. {description}` | The debounced polite announcement. `{description}` is the chosen slide's caption → alt, read from the document at speak time so live machine translation reaches it. |
| `count` | `{index} / {total}` | The visible, aria-hidden position readout. |
| `roleDescription` | `carousel` | Applied as `aria-roledescription` at enhance time only (before that there is no carousel to describe). |
| `chooseImage` | `Choose an image` | The tablist's name (served hidden text; runtime fallback for hand-written markup). |
| `previousImage` / `nextImage` | `Previous image` / `Next image` | Step-button names — served hidden real text inside each button. |
| `dotName` | `Image {index} of {total}: {label}` | A dot's name. Position **and** the slide's own name: a dot shows nothing of its image, and a bare position would break the name graph. |
| `filmstripHint` | `Horizontally scrollable. While the strip is focused, the arrow keys scroll it; Home and End jump to its ends.` | The filmstrip's operating hint — document text, served `hidden` (it is false until the strip is a real overflowing scroller) and revealed, referenced by `aria-describedby`, in lockstep with the conditional tab stop. |

## Anatomy

Served (complete without JavaScript; ✚-marked parts are revealed or created
only after enhancement). The controls subtree differs per variant; the stage
does not:

```text
blocks-carousel[variant][role=group][aria-labelledby]   data-blocks-part="carousel"
├── span.blocks-visually-hidden (the set's name)
├── ✚ span.blocks-carousel__hint[hidden] (filmstrip; revealed while the strip scrolls)
├── div.blocks-carousel__frame                          data-blocks-part="carousel-frame"
│   └── div.blocks-carousel__stage                      data-blocks-part="carousel-stage"
│       └── figure.blocks-carousel__slide ×N            data-blocks-part="carousel-slide"
│           ├── img.blocks-carousel__media              data-blocks-part="carousel-media"
│           └── figcaption.blocks-carousel__caption     data-blocks-part="carousel-caption"
├── ✚ div.blocks-carousel__controls (served [hidden])   data-blocks-part="carousel-controls"
│   ├── div.blocks-carousel__head                       data-blocks-part="carousel-head"
│   │   ├── p.blocks-carousel__count (aria-hidden; not in filmstrip)  data-blocks-part="carousel-count"
│   │   └── div.blocks-carousel__nav                    data-blocks-part="carousel-nav"
│   │       └── button.blocks-carousel__step ×2         data-blocks-part="carousel-step"
│   │           ├── svg.blocks-carousel__caret (aria-hidden)
│   │           └── span.blocks-visually-hidden (name; picker variants only)
│   └── div.blocks-carousel__strip (picker variants)    data-blocks-part="carousel-strip"
│       ├── span.blocks-visually-hidden (tablist name)
│       ├── div.blocks-carousel__viewport (thumbnails)  data-blocks-part="carousel-viewport"
│       └── div.blocks-carousel__track[role=tablist]    data-blocks-part="carousel-track"
│           ├── button.blocks-carousel__thumb[role=tab] data-blocks-part="carousel-thumb"
│           │   ├── img.blocks-carousel__thumb-media (alt="" presentation)  data-blocks-part="carousel-thumb-media"
│           │   └── span.blocks-visually-hidden (the slide's name)
│           └── button.blocks-carousel__dot[role=tab]   data-blocks-part="carousel-dot"
│               └── span.blocks-visually-hidden ("Image 3 of 9: …")
└── p.blocks-carousel__status[aria-live=polite] (picker variants)  data-blocks-part="carousel-status"
```

At enhance time the runtime adds, and at disconnect fully removes:
`aria-roledescription` on the root; `role="tabpanel"`, `aria-labelledby`,
a roving `tabindex`, and `hidden="until-found"` on the slides (picker
variants).

The **filmstrip** is the shared scroll-region machine
(`@blocks-md/core/behaviors/scroll-region`, the same one behind `prose-pre`,
`prose-table` and `product-shelf`), so its stage carries a `role="group"`, the
set's name, the hint reference and `tabindex="0"` only **while the strip
genuinely overflows** — never while it holds focus, whatever the width. Four
things move it: a scroll, a resize of the strip *or of its first figure*, any
mutation inside it (a client-side filter that shortens the set re-measures),
and `document.fonts.ready`. Two consequences to design around:

- **The set's name is handed over, never copied.** While the stage is the tab
  stop it is the named group and the root drops its own `role`/
  `aria-labelledby`; the moment the stage stops being a tab stop the root takes
  them back. There is exactly one named group in every state, and it is always
  the element a reader can land on.
- **The operating hint is served `hidden`** and revealed in the same step —
  it describes arrow keys that scroll nothing until the strip is a real
  scroller, and visually hidden text is still in the accessibility tree.

`disconnectedCallback` is the full inverse of all of it (naming back on the
root, stop and description off the stage, hint back behind `[hidden]`), so a
client-side router that moves the element passes it through served-complete
and it re-enhances cleanly.

## Theming

Component-local knobs (set on `blocks-carousel` or any ancestor; the
per-view and aspect knobs are also settable per instance):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-carousel-margin-block` | `var(--blocks-space-8)` | Block margin around the component; collapses with consumer flow margins. Set `0` if your flow system owns spacing. |
| `--blocks-carousel-per-view` | `3.35` → `8.4` across breakpoints (`1.35` → `4.4` filmstrip) | How many items fit across the strip. **Fractional on purpose** — the peeking next item is the layout's own "there is more" signal. Keep it low enough that thumbnails stay ≥ 36px tall. |
| `--blocks-carousel-gap` | `var(--blocks-space-2)` (`--blocks-space-4` filmstrip) | Gap between strip items. |
| `--blocks-carousel-bleed` | `var(--blocks-space-2)` | Focus-ring room at the scrollport edges (opened, then taken back with a negative margin). |
| `--blocks-carousel-fade` | `var(--blocks-space-6)` (`--blocks-space-8` filmstrip) | Edge-fade width, and — via `scroll-padding-inline` — the distance a focused item is kept clear of a fade. One number, two mechanisms. |
| `--blocks-carousel-aspect` | set inline from the `aspect` prop | The miniatures' shape. Prefer the prop (it validates); the token is the hand-written-markup hook. |
| `--blocks-carousel-radius` | `var(--blocks-radius-3)` | Stage image corner rounding. |

Every themeable element carries a `data-blocks-part` attribute (see
Anatomy). Style by part, not by class:

```css
[data-blocks-part="carousel-thumb"] {
  border-radius: 0;
}

[data-blocks-part="carousel"] {
  --blocks-carousel-per-view: 5.5;
}
```

Global tokens consumed, with measured ratios (WCAG 2.x relative luminance
against the kit's default palette, restated at each consumption site in
`carousel.css`): `--blocks-ink-dim` (captions and step glyphs, 8.45:1 light ·
10.65:1 dark on ground; hover lifts to `--blocks-ink` on the hover plane,
18.16:1/14.50:1), `--blocks-ink-faint` (count 4.95:1/7.66:1 AA at meta size;
dot rings — ≥ 3:1 non-text), `--blocks-accent` (selected thumb border and dot
fill, 17.93:1/15.72:1 — ≥ 3:1 non-text with room), `--blocks-bg-ground` (edge
fades, decorative), `--blocks-bg-row`, `--blocks-bg-raised`,
`--blocks-rule`/`-strong` (furniture), plus spacing/type/radius/
motion-composite tokens. Disabled steps composite to 1.80:1/2.20:1 —
inactive-control exemption, recorded not estimated.

**A step button hovers onto `--blocks-bg-row`, not onto `--blocks-bg-raised`,
and that is a correction rather than a preference.** On the kit's default
palette the raised plane and the ground plane are the same pure white in light
mode (1.00:1), so raising a control onto it changed nothing a reader could see.
`--blocks-bg-row` is the token whose documented role is exactly this surface,
and it restores the plane at 1.09:1 light · 1.31:1 dark. The plane was never
the only channel — the glyph also steps `--blocks-ink-dim` → `--blocks-ink` and
the border `--blocks-rule` → `--blocks-rule-strong` — but a hover state should
not be silently one channel short.

**The dot picker leans harder on shape in dark.** The selected fill against a
resting ring — `--blocks-accent` against `--blocks-ink-faint` — is 3.62:1 light
but 2.05:1 dark, because the kit's default palette is neutral end to end and a
chosen dot and an unchosen one are close in tone there. It is not colour alone
(WCAG 1.4.1): the resting mark is a 0.625rem hollow ring and the selected mark
is a solid 1.375rem pill — 2.2× the width, filled versus hollow, both of which
survive greyscale and forced colors.

## Accessibility

**Semantics.** Served: a named `role="group"` (name is hidden document
text — it survives machine translation) holding a plain figure list.
Enhanced picker variants: the strip is a real `role="tablist"` of
`role="tab"` buttons with `aria-selected` and a roving tabindex; slides
become `role="tabpanel"`, each named by its tab; the root gains
`aria-roledescription="carousel"` — at enhance time only, because until then
there is no carousel to describe. Thumbnail images are `alt=""
role="presentation"`: the button's hidden-text name already says what the
miniature shows. Dots carry position **and** name ("Image 3 of 9: The empty
state") — every variant keeps the full accessible-name graph. Enhanced
filmstrip: the figure list itself becomes a labelled `role="group"` scroller
with an `aria-describedby` operating hint and a **conditional** tab stop
(none when the set fits — and never demoted while it holds focus). The name
is the root's, **handed over** for exactly as long as the strip is that tab
stop rather than duplicated onto it, so a reader never meets two groups with
one name around one set of images; the hint is served `hidden` and revealed in
the same step, because until the strip is a real scroller it describes keys
that do nothing.

**The filmstrip runs the kit's shared scroll-region machine** — literally the
same code as `prose-pre`, `prose-table` and `product-shelf`
(`@blocks-md/core/behaviors/scroll-region`), which is why the stop, the group,
the name, the description and the hint span's visibility can only ever change
together, why a strip that stops overflowing after a client-side filter or a
webfont swap re-measures at all, and why a scroll frame that changes nothing
writes nothing to the accessibility tree. The one difference from its
siblings is the direction: theirs subtract a served stop, the filmstrip's is
**additive**, because without JavaScript the stage is not a scroll container
at all (the stylesheet gates `overflow` on `[data-blocks-ready]`), so there is
no served overflow that a missing stop could strand.

**Manual activation, and why it must stay.** Arrow keys in the tablist move
focus without selecting; Enter/Space (the button's native click) chooses.
Automatic activation would swap the image, the caption, and the announcement
on every arrow press as the reader passes thumbnails on the way to the one
they want — live-region spam removed at the source rather than throttled
afterwards. This is the mirror of `<blocks-tabs>`' automatic activation
(nothing announces there); do not "fix" either to match the other. Arrows do
not wrap: the set is ordered, so "nothing before the first image" is
information, and Home/End cover the long jump.

**Wrapping is opt-in (`wrap`), and the default is the refusal.** Left alone,
Previous on the first image and Next on the last are `aria-disabled`: the set
is a sequence, it has a first and a last, and a control that silently
teleports a reader from one end to the other takes away the only cue they had
that they reached the end. `wrap` is for sets that are a CYCLE rather than a
sequence — colour ways, rotations, variants with no natural first — where the
ends are an accident of source order and refusing at them is the surprise.
With it set no step is ever spent, and the live region does the work of
saying where the reader landed ("Image 1 of 6" after Next on the last).

It is not autoplay and does not lead there: nothing in this component
advances on a timer, ever (WCAG 2.2.2). The reader presses a button for every
step; `wrap` only changes where the last one lands.

**`aria-disabled`, not `disabled`, on the picker step buttons**: pressing
next repeatedly to the end of the set would otherwise disable the button
that has focus, and a disabled element cannot hold focus — focus would fall
to the document body while the reader was still working. The button stays
focusable and refuses the press. (The filmstrip's steps are the deliberate
opposite — `aria-hidden`, `tabindex="-1"`, really `disabled` — they only
scroll, so they stay out of AT and the tab order entirely.)

**One debounced polite live region** (150 ms): stepping through four images
queues one announcement ("Image 4 of 9. The settings screen."), not four.
The description is read from the document (caption → alt) at speak time, so
in-browser machine translation reaches announcements. The count readout is
`aria-hidden` — the tab already announces its position, and saying it twice
helps nobody.

**Keyboard:**

| Where | Key | Behavior |
| --- | --- | --- |
| Tablist (thumbnails/dots) | `←` / `→` | Move focus along the strip **without selecting** (direction-aware in RTL). No wrap. |
| Tablist | `Home` / `End` | Focus first / last thumbnail (without selecting). |
| Tablist | `Enter` / `Space` | Choose the focused thumbnail (native button click). |
| Step buttons | `Enter` / `Space` | Previous / next image; at the ends the button refuses and keeps focus. |
| Stage (focused slide) | `←` / `→` | Previous / next image — the stage-level navigation the source lacked. Focus follows onto the new slide. |
| Shown slide | `Tab` / `Shift+Tab` | The shown slide is a tab stop (roving panel tabindex — hidden slides never are): Tab reaches it forward from the content above the carousel; from the picker it is `Shift+Tab` back through the two step buttons, because the stage precedes the controls in DOM order. The stop exists so the stage arrow keys have a slide to land on and so carried focus has a target. |
| Filmstrip (focused strip) | `←` / `→` | Native scrolling (the tab stop exists so a strip of non-focusable figures is keyboard-reachable at all — WCAG 2.1.1). |
| Filmstrip | `Home` / `End` | Jump to the ends (script — they are block-axis keys the browser would hand to the page). Left alone when the strip cannot scroll. |
| Everywhere | `↑` / `↓` | Deliberately untouched — the page keeps scrolling from inside the component. |

**Right-to-left.** Every horizontal affordance here is direction-aware, and
each reads the direction from its own element's computed style at the moment
of use rather than from a cached value or from the document. The tablist and
stage arrows swap (`←` moves to the *next* image in an RTL strip); `Home` and
`End` do not, because they are the ends of the sequence; the step buttons and
the swipe follow the strip's visual axis; the carets rotate under `:dir(rtl)`
so they point along the axis they move; and the edge fades keep their logical
sides while their gradients flip. Measured in Chrome on a `dir="rtl"` fixture:
thumbnails painted at x = 261 / 164 / 66, and `ArrowRight` from the middle one
moved focus to x = 261 — the one on the right. The filmstrip's step buttons
asked for −940 px on *next* and +940 px on *back* against a scroll range of
−377…0, and `Home`/`End` asked for 0 and −1398; the `data-overflow-start` /
`-end` hooks were absent/present at scroll offset 0, both present in the
middle, and present/absent at −room, so a fade only ever appears at an end
with genuinely more content. **One caveat, not yet fixed:** the visible
`1 / 6` counter is `aria-hidden` decoration whose two numbers are bidi-reordered
in an RTL paragraph (measured: the total painted 18 px to the left of the
current, so it reads `6 / 1`). Translators can supply an RTL-safe
`strings.count`; a page keeping the English default in an RTL document should
override the counter's `direction`.

**Touch.** On the stage a horizontal swipe (touch/pen; 48px, and it must
dominate the vertical axis) steps the set. `touch-action: pan-y pinch-zoom`
keeps vertical page panning and pinch zoom native, and the runtime never
calls `preventDefault` on a pointer event — a vertical swipe over the
carousel scrolls the page, always. The strip and filmstrip scroll natively;
`overscroll-behavior-inline: contain` keeps a sideways fling from becoming
the browser's back gesture. **No wheel listener exists, and none may be
added** — a strip that captures the wheel is a page the reader cannot
scroll past.

**Find-in-page.** Hidden slides are `hidden="until-found"`, so a search can
match caption text in a slide that is put away; `beforematch` routes the
reveal through the selection machinery (tabs, count, previous slide all
follow) without moving focus — the reader is mid-search. Engines without
until-found degrade to boolean hidden and lose only the search reach.

**Motion.** All transitions compose from tokens the kit zeroes centrally
under reduced motion; the runtime reads `prefers-reduced-motion` **live** at
every smooth scroll and drops to `auto`. The initial strip positioning is
never smooth — a strip that scrolls itself on page load is the
auto-advancing carousel this component exists not to be. Caret rotations are
exempt from `--blocks-motion-scale`: the angle is what the control means.

**Focus safety.** Hiding the shown slide while it holds focus carries focus
to the new slide (never dropped to `<body>`); the strip's inline focus
reveal compensates Chromium's sliver-visibility behavior and parks focused
items clear of the edge fades (`scroll-padding-inline`, one shared number);
fades are painted over content, never masks, so a focus ring is never
erased; the filmstrip's tab stop is never removed under focus (demotion
defers to blur).

**Build guards** (errors, not warnings — each names the component, the
offending value, and the fix): blank `label`; fewer than two slides; `start`
outside the set; blank/missing `alt` (no decorative escape); missing or
zero `width`/`height`; a supplied slide `label` or `caption` that is blank
(an interpolation that came up empty would otherwise flow into a tab's or
dot's hidden-text name — an unnamed control); a `thumb` without its own
intrinsic dimensions (or thumb dimensions without a thumb); an unrecognized
`variant`; a malformed `aspect` (also the injection guard — the value lands
in a style attribute).

**Runtime bail-outs**: a missing stage, controls, tablist, or live region, a
tab/slide count mismatch, fewer than two slides, an unnamed root, or an
unknown variant each make the runtime refuse to enhance, leaving the served
figure list — complete and correct — rather than a half-wired picker.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not add autoplay, a timer, or a "resume" control — there is no
  option for it, and none may be added.** Auto-advancing content is a WCAG
  2.2.2 obligation the moment it exists, and it moves the thing a reader is
  looking at while they are looking at it. This is kit policy, not a
  default.
- **Do not add a wheel listener to the strip or the filmstrip.** A scroller
  that captures the wheel to move itself sideways is a page the reader
  cannot scroll past. Trackpads, shift+wheel, and touch already work —
  natively.
- **Do not convert the tablist to automatic activation** ("select on
  arrow"): every arrow press would swap the image and fire the live region
  while the reader is merely looking along the strip. Manual activation is
  the announcement discipline, not a styling choice.
- **Do not swap the step buttons' `aria-disabled` for `disabled`.** At the
  end of the set the disabled attribute would kill the focused button and
  drop the reader to the document body. The refusal is the feature.
- **Do not replace the hidden-text names with `aria-label`s.** Real text
  survives machine translation and composes into accessible names; the kit
  serves every name as document text (conventions §5).
- **Do not give dots position-only names** ("slide 3") by overriding
  `dotName` down to the index. A dot shows nothing of its image; without the
  slide's name the picker is a row of numbered mystery buttons — the name
  graph is the variant's admission ticket.
- **Do not set `display` on `.blocks-carousel__slide`,
  `.blocks-carousel__controls` or `.blocks-carousel__hint` in your own
  (unlayered) CSS.** All three are hidden by the `hidden` attribute (restated
  at class specificity inside the kit's layer, including the until-found
  `content-visibility` mirror), and an unlayered `display` rule defeats it —
  every slide shows forever, a dead picker appears before the script attaches,
  or a visually hidden sentence tells a screen-reader user that arrow keys
  scroll a vertical list of figures.
- **Do not write `role`, `aria-labelledby` or `tabindex` onto
  `.blocks-carousel__stage` in hand-written filmstrip markup.** The runtime
  hands the root's own naming to the stage while the strip is a tab stop and
  hands it back when it is not; a second copy makes one set of images two
  groups with one name, announced twice, in every state. A served `tabindex`
  is worse: it is a permanent tab stop on a strip that may have nothing to
  scroll, which is the keyboard noise the conditional stop exists to remove.
- **Do not serve the filmstrip's hint span un-hidden** (or un-hide it from
  your own CSS). Without the script the stage is a vertical figure list, so
  the sentence is false — and visually hidden text is still read in browse
  order. The runtime owns that attribute in both directions.
- **Do not raise `--blocks-carousel-per-view` until thumbnails fall under
  36px.** The thumbs are the primary controls; the kit's default ramp keeps
  them comfortably above the target-size floor at every breakpoint.
- **Do not set `priority` on more than one carousel per page**, and do not
  omit `thumb` files on long sets — the strip would lazily fetch full-size
  images at 80px wide.
- **Do not bolt a heading into the `label`** ("Figure 3: Screens…"). The
  label names the group; if the set needs a heading, write one in the
  document above it, where every reader gets it.
