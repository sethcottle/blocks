---
name: lightbox
title: Lightbox
description: Opt-in per-figure image enlargement in a native dialog — keyboard-complete zoom/pan with real-pixel sizing (panning is native scroll), fit modes, a wheel preference, and prev/next flow through a gallery's set.
category: media
a11y_summary: Native dialog focus containment, focus returned on close, every zoom mode funneled through one keyboard-reachable setScale core, aria-disabled ends that never drop focus, and a debounced polite live region for set navigation.
---

## Install

```bash
npx shadcn@latest add @blocks/lightbox
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/lightbox/` (`Lightbox.astro`,
`lightbox.css`, `guards.ts`) into `src/components/blocks/lightbox/` and
install the behavior package the skin imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site:

```css
@import "@blocks-md/core/styles/blocks.css";
```

Pairs with [figure](./figure.md) (whose `zoom` prop stamps the
`data-zoom` mark) and [gallery](./gallery.md) (whose class defines the
prev/next set). Neither imports this component; the coupling is two
attribute/class contracts, documented from both sides.

## Usage

Render **once per page**, anywhere — by convention after the content. The
runtime enhances every `.blocks-figure[data-zoom]` in the whole document,
wherever the element sits, so one is all a page needs (and see the
anti-pattern below for what a second one does):

```mdx
import Figure from "../components/blocks/figure/Figure.astro";
import Lightbox from "../components/blocks/lightbox/Lightbox.astro";

<Figure src="/img/detail.png" alt="…" width={2400} height={1600} zoom />

<Lightbox />
```

With options — a scroll-preferring wheel, a fit-width opening state, a
finer zoom ladder:

```mdx
<Lightbox wheel="scroll" fit="width" step={1.25} maxScale={6} />
```

Localized:

```mdx
<Lightbox
  strings={{
    enlarge: "Vergrößern. ",
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    fitButton: "Ganzes Bild einpassen",
    close: "Schließen",
    previous: "Vorheriges Bild",
    next: "Nächstes Bild",
    enlargedImage: "Vergrößertes Bild. {alt}",
    stage: "Vergrößertes Bild",
    keys:
      "Plus vergrößert, Minus verkleinert, Null passt das ganze Bild ein, Eins zeigt Originalgröße, die Pfeiltasten verschieben den Ausschnitt, Escape schließt.",
    position: "Bild {index} von {total}. {description}",
  }}
/>
```

Hand-written pages: mark figures with `data-zoom` (see the
[figure doc](./figure.md)'s HTML form), add
`<blocks-lightbox></blocks-lightbox>` once, and import the runtime once:

```html
<script type="module">
  import "@blocks-md/core/behaviors/lightbox";
</script>
```

Figures added after load (a client-side content refresh) are picked up by
calling `document.querySelector("blocks-lightbox").refresh()`.

**The served state is nothing, and that is the correct §1 state.** The
progressive-enhancement invariant protects *content*, and the figure and
gallery ARE the served content — complete, correct documents on their
own. Everything visible about this feature (the trigger button, the
dialog, the zoom ladder) is interaction, which cannot exist without the
behaviour that answers it, so none of it is in the HTML: with the script
blocked, still in flight, or failed there is no trigger, no dialog, and
no attribute doing nothing. A figure is a figure. Serving a dead trigger
to wire up later would be the exact shape conventions §1.2 forbids — a
control whose name predates its behaviour. Because nothing is served,
nothing in `lightbox.css` needs a `[data-blocks-ready]` gate either: the
runtime's ready attribute gates only its own re-entrancy.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `wheel` | `"zoom" \| "scroll"` | `"zoom"` | What a plain (unmodified) wheel over the picture does. `"zoom"`: zoom toward the pointer. `"scroll"`: native scrolling; only a pinch zooms. A pinch (Ctrl+wheel — what every engine synthesises for the trackpad gesture) zooms in both modes; Ctrl/Cmd with a *key* stays the browser's own zoom in both. Other values fail the build. |
| `fit` | `"contain" \| "width" \| "height"` | `"contain"` | What the Fit button, the `0` key, and the opening state target. The zoom-out floor is always the contain scale, so the whole image stays reachable in every mode. Fit never upscales. Other values fail the build. |
| `step` | `number` | `1.5` | Multiplier per zoom press. Must be ≥1.01 and ≤8 (build-guarded, and the bounds are exactly the runtime's: below 1.01 a ladder never visibly moves; above 8 a press is a teleport). The ladder lands exactly on 100% when a step would cross it. |
| `maxScale` | `number` | `4` | Zoom ceiling in multiples of the file's intrinsic pixels. Must be >1 and ≤32 (build-guarded). |
| `strings` | `Partial<LightboxStrings>` | English | Overrides for every UI string — see the table below. |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-lightbox>` root. |

Strings surface (`LightboxStrings` — every entry overridable via the
`strings` prop, the `strings` JSON attribute, or the element property;
flat `{placeholder}` templates so grammar survives translation, never
concatenation):

| Key | English default | Notes |
| --- | --- | --- |
| `enlarge` | `"Enlarge. "` | Hidden text opening the trigger's name; the image's own alt follows it by being inside the button. Keep the trailing separator. |
| `zoomIn` / `zoomOut` | `"Zoom in"` / `"Zoom out"` | Button names (hidden text + `title` tooltip). |
| `fitButton` | `"Fit the whole image"` | The fit button's name. |
| `close` | `"Close"` | The close button's name. |
| `previous` / `next` | `"Previous image"` / `"Next image"` | Set-navigation button names. |
| `enlargedImage` | `"Enlarged image. {alt}"` | The dialog's accessible name. |
| `stage` | `"Enlarged image"` | The pannable stage's name (a named `role=group` scroll container). |
| `keys` | "Press plus to zoom in, …" | The keyboard summary announced with the dialog (aria-describedby). |
| `zoomSubject` | `"Zoom "` | Hidden subject inside the readout, so announcements are "Zoom 150%", never a bare number. |
| `zoomLevel` | `"{percent}%"` | The readout's visible value. |
| `count` | `"{index} / {total}"` | The visible (aria-hidden) set counter. |
| `position` | `"Image {index} of {total}. {description}"` | The polite live-region announcement after set navigation. |

## Anatomy

Everything below is **runtime-built** (nothing exists in served HTML).
The trigger, per enhanced figure:

```text
figure.blocks-figure[data-zoom][data-blocks-lightbox-ready]
└── button.blocks-lightbox__trigger                data-blocks-part="lightbox-trigger"
    ├── span.blocks-visually-hidden                ("Enlarge. " — the name's action half)
    ├── (the figure's img or picture, moved inside — its classes travel with it)
    └── span.blocks-lightbox__trigger-mark         data-blocks-part="lightbox-trigger-mark" (aria-hidden chip)
```

The dialog, built once per `<blocks-lightbox>` on first open, inside the
element (so a router swap carries it away):

```text
blocks-lightbox[data-blocks-ready]                 data-blocks-part="lightbox"   (display: contents)
└── dialog.blocks-lightbox__dialog                 data-blocks-part="lightbox-dialog"
    ├── p#…-name.blocks-visually-hidden            (dialog name — document text, aria-labelledby)
    ├── p#…-keys.blocks-visually-hidden            (keyboard summary — aria-describedby)
    ├── span#…-stage-name.blocks-visually-hidden   (stage name)
    ├── p[role=status].blocks-visually-hidden      data-blocks-part="lightbox-live"  (set announcements)
    ├── div.blocks-lightbox__bar                   data-blocks-part="lightbox-bar"
    │   └── div.blocks-lightbox__tools             data-blocks-part="lightbox-tools"
    │       ├── div.blocks-lightbox__nav           data-blocks-part="lightbox-nav"   ([hidden] for a set of one)
    │       │   ├── button[data-act=prev]          data-blocks-part="lightbox-button"
    │       │   ├── span.blocks-lightbox__count    data-blocks-part="lightbox-count" (aria-hidden)
    │       │   └── button[data-act=next]
    │       ├── div.blocks-lightbox__zoom          data-blocks-part="lightbox-zoom"
    │       │   ├── button[data-act=out] · output.blocks-lightbox__level (data-blocks-part="lightbox-level") · button[data-act=in] · button[data-act=fit]
    │       └── button[data-act=close]
    ├── div.blocks-lightbox__stage[role=group][tabindex=0]  data-blocks-part="lightbox-stage"
    │   └── img.blocks-lightbox__image             data-blocks-part="lightbox-image"
    └── p.blocks-lightbox__caption                 data-blocks-part="lightbox-caption" ([hidden] when empty)
```

The image is sized in **real pixels** (CSSOM width), never transformed,
so the stage is an ordinary scroll container and panning is native
scrolling — arrow keys, Page keys, Home/End, trackpad, touch drag, and
visible scrollbars, none of them implemented here.

Responsive figures keep the real-pixel contract: the dialog copies the
figure's **candidate list** (for a `<picture>` figure, the active
source's — the dark variant the reader is looking at is the one
enlarged) with `sizes="100vw"`, so the browser re-selects a
full-screen-appropriate file instead of stretching the reading-column
candidate the figure had chosen; the intrinsic `width`/`height` stay the
full asset's, so "Zoom 100%" still means one image pixel per CSS pixel.
The fit floor is re-measured when a lazily loaded set member finishes
decoding and when the viewport resizes while the dialog is open — a
fitted image stays fitted, a zoomed one keeps its scale within the
corrected bounds.

## Theming

Component-local knobs:

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-lightbox-button-size` | `2.75rem` | The bar discs (44px — WCAG 2.5.5 AAA). Do not go below `2.25rem` (36px), the kit's target floor. |
| `--blocks-lightbox-mark-size` | `2.25rem` | The trigger chip (an indicator — the true target is the whole picture). |
| `--blocks-lightbox-mark-inset` | `var(--blocks-space-3)` | The chip's offset from the picture's corner. |
| `--blocks-lightbox-backdrop` | 92% ground | The `::backdrop` tint. Goes solid automatically under `prefers-reduced-transparency`. |

Style by part, not by class:

```css
[data-blocks-part="lightbox-button"] {
  border-width: 1px;
}

[data-blocks-part="lightbox-caption"] {
  font-style: italic;
}
```

Global tokens consumed, with measured ratios (WCAG 2.x relative
luminance against the kit's default palette, light · dark, restated at the
consumption sites in `lightbox.css`): buttons and readout `--blocks-ink` on
`--blocks-bg-ground` — 19.80:1 · 18.97:1 (the disc is a
ground fill in an ink ring: the far ends of the theme's own scale, so
one of the two separates from whatever is behind it); hover/focus fill
`--blocks-accent-on` on `--blocks-accent` — 17.18:1 / 14.23:1 AAA;
aria-disabled dimming `--blocks-ink-faint` on ground — 4.95:1 / 7.66:1 (recorded
though inactive controls are 1.4.3-exempt; stays above the 3:1 non-text
floor so the control never vanishes); caption and count
`--blocks-ink-dim` on ground — 8.45:1 / 10.65:1 AAA at the small size. The trigger
chip's composite over unknown image pixels cannot carry a fixed ratio —
stated in the stylesheet, with the four channels that do not depend on
it (whole-picture target, hidden-text name, zoom-in cursor, focus ring).

Two things the kit's neutral default palette changes here, both measured and
neither patched with a colour. The **disabled step is a smaller tonal move in
dark**: `--blocks-ink` against `--blocks-ink-faint` is 4.00:1 light but 2.48:1
dark. It is still plainly visible, and the state's real channel is
`aria-disabled` plus the cursor, not the tone. And on the hover fill **the
disc's ink ring disappears into the accent** (1.10:1 light · 1.21:1 dark), which
is by design: the whole disc becomes one solid accent shape travelling 17.93:1
light · 15.72:1 dark from its resting fill, against the dialog's own ground
plane rather than against unknown image pixels.

These ratios describe the defaults the kit ships; `--blocks-ink`,
`--blocks-ink-faint`, `--blocks-accent`, `--blocks-accent-on` and
`--blocks-bg-ground` all bridge shadcn variables, so a consumer who defines
those owns the ratios that result.

## Accessibility

**The platform does the hard parts.** `<dialog>.showModal()` supplies
focus containment, Escape, top layer, and inertness of the page behind —
no hand-rolled focus trap. On close, focus returns to the trigger of the
image the reader was *last* inspecting (the opener when no navigation
happened; the current figure's trigger after prev/next — the dialog's
subject moved, and focus follows it), falling back to the opener if that
figure is gone.

**Keyboard-complete by construction, not by checklist**: every gesture —
wheel, pinch, double click, double tap, buttons, and every fit mode —
funnels into the same `setScale()` a key reaches, so nothing can reach a
zoom state a keyboard cannot.

| Key | Behavior |
| --- | --- |
| `+` / `=` | Zoom in one step (lands exactly on 100% when a step would cross it). |
| `-` / `_` | Zoom out one step (floor: the whole image). |
| `0` | Fit — the configured `fit` mode's target. |
| `1` | Actual size (100%). |
| Arrows, `PageUp`/`PageDown`, `Home`/`End` | Pan — the platform's own scrolling; focus starts on the stage so they work immediately. |
| `Tab` | Through the bar controls (prev/next when a set is open, zoom ladder, close). |
| `Escape` | Close — the dialog's own. |
| `Ctrl`/`Cmd` + keys | Untouched: the browser's zoom stays the browser's. |

The single-character shortcuts are announced up front — the keys sentence
is the dialog's `aria-describedby` — and are WCAG 2.1.4-exempt: active
only while the modal has focus, with no text input anywhere inside it.

**The zoom readout** is a real `<output>` (native `role=status`) with a
hidden "Zoom " subject inside it, so changes announce as "Zoom 150%",
never a bare number. It only updates when the text changes, so a set
navigation landing on the same percentage does not talk over the position
announcement. Fit and Zoom out disable together at rest (in the default
contain mode), forming a second, non-numeric answer to "am I zoomed in".

**aria-disabled, never `disabled`** — the extraction's mandated fix. The
source disabled the focused button at the ladder's ends, dropping focus
to `<body>`. Here the ends are `aria-disabled`: announced, still
focusable, and honestly inert (an activation guard makes the press a
no-op). The same discipline is what keeps focus alive at a gallery set's
ends.

**The set flow** (opened from inside a [gallery](./gallery.md)): prev /
"2 / 5" / next appear in the bar — only for sets of two or more — and
navigation swaps the image, name, caption, and count with **focus never
moved**: the reader's focus stays on the button they pressed, including
when it just became an aria-disabled end. One debounced (300ms trailing,
repeat-suppressed) polite `role="status"` region announces "Image N of M.
{description}". Navigation does not wrap: a gallery is an ordered
sequence, and "there is nothing before the first image" is information.
In RTL documents the bar mirrors itself (flex order is logical) and the
chevron glyphs flip with it (`:dir(rtl)` in `lightbox.css`), so the
arrows always point along the set's reading direction.

**Right-to-left, the rest of it.** The stage is a real scroll container and the
arrow, Page, `Home` and `End` keys are handed to the platform untouched, so
panning by keyboard is the browser's own behaviour in both directions. The
pointer pan and the zoom anchoring are physical-delta arithmetic on the signed
`scrollLeft`, which needs no direction of its own: `scrollLeft` still increases
to the right in an RTL scroller, it simply runs `−room…0` instead of `0…room`.
Measured in Chrome on a `dir="rtl"` fixture at 1370 px of horizontal room:
zooming in parked the image at `scrollLeft` −703 (centred), assigning `−room`
gave −1370 and assigning `+room` clamped to 0, and a 80 px rightward drag moved
the picture 80 px to the right — content following the finger, as in LTR.

**The trigger** is created only at enhancement, so its name never
predates its behaviour: a button wrapping the picture (the picture IS the
control, exactly its size at every viewport), named by hidden document
text ("Enlarge. ") plus the image's own alt. **No alt, no trigger** — on
a decorative image the button would announce an action with no object;
the figure's build guard refuses `zoom + decorative`, and the runtime
enforces the same rule where there is no build. The chip in the corner is
always visible, not hover-only (hover-only affordances are invisible to
touch and to keyboard readers until focus lands).

**Touch**: native pan and native pinch are untouched (drag is bound to
mouse pointers only; nothing sets `touch-action: none`). Double tap is
claimed via `touch-action: manipulation` — the narrowest value that frees
the gesture.

**Motion**: the fades compose from `--blocks-transition-quick` and the
button hover scale multiplies `--blocks-motion-scale`, both zeroed
centrally under reduced motion; the runtime never awaits a transition.
Panning and zooming are direct manipulation — state, not animation — and
are never eased.

**Build guards** (errors with corrective messages): unrecognized `wheel`
or `fit`; `step` outside [1.01, 8]; `maxScale` outside (1, 32]. The
runtime mirrors each bound forgivingly for hand-written attributes
(default + console note — a hand-written page must never throw on
click); the guard bounds are the runtime's own, so a guard-passing page
is never silently re-defaulted. Image rules live with the figure's
guards.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not serve your own trigger buttons** ("so it works without JS").
  A trigger with no dialog behind it is a named control that does
  nothing — the exact failure conventions §1.2 exists to prevent. The
  figure without a trigger *is* the correct no-JS state.
- **Do not swap `aria-disabled` back to `disabled`** on the ladder or the
  set buttons because it "handles the no-op for free". `disabled` drops
  focus to `<body>` the moment a reader reaches an end with the keyboard;
  the activation guard already handles the no-op, without the focus loss.
- **Do not make the set navigation wrap.** The ends carry real
  information in an ordered sequence, and a wrap turns "I have seen
  everything" into an infinite loop a screen-reader user cannot detect.
- **Do not replace real-pixel sizing with a CSS transform** to zoom "more
  smoothly". A transformed image does not grow its scroll box, so panning
  stops being native scrolling and every key/touch/scrollbar behavior
  listed above has to be reimplemented — that sizing decision is the
  component.
- **Do not default `wheel="zoom"` into long article pages without
  weighing it** — a reader wheel-scrolling past an open dialog expects
  scroll. That is exactly what the `wheel="scroll"` option is for; choose
  per site, not per fashion.
- **Do not remove the trigger chip's rest-state visibility** (hover-only
  reveals). Touch users and keyboard users sweep no pointer; they would
  discover the feature only by accident.
- **Do not render more than one `<Lightbox />` on a page.** Ownership is
  page-wide because the behavior is: this component enhances the whole
  document, not its own subtree, so the first instance to connect claims
  every opted-in figure and a second instance's `wheel`, `fit`, `step`,
  `maxScale` and `strings` apply to nothing at all. The runtime prints a
  console warning naming exactly that rather than failing silently, and a
  standby takes the page over if the owner is ever removed — but the fix
  is one instance with the options on it. The shape that trips this is an
  article body assembled from MDX partials, each rendering its own copy:
  put the component in the layout, not the partial.
- **Do not render the dialog markup yourself or move it out of
  `<blocks-lightbox>`.** The element owns its dialog's lifecycle — a
  router swap closes and removes it through disconnection; a dialog
  parked elsewhere outlives its owner and leaves a modal corpse in the
  top layer.
- **Do not suppress the `.blocks-lightbox__dialog:not([open])` rule.**
  Without it a closed dialog keeps its class-set `display: grid` over
  the whole viewport at opacity 0 and swallows every click on the page
  (measured in the source system; the rule's comment carries the
  numbers).
