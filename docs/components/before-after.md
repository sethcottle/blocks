---
name: before-after
title: Before / After
description: An image-comparison slider built on a real range input stretched invisibly over the picture — keyboard, touch, and screen-reader support come from the platform, and the no-JS state is the two figures stacked under their state names.
category: media
a11y_summary: A native range input is the divider (platform keyboard/AT/touch for free), aria-valuetext names both states' shares in translator-overridable grammar, and both images keep their alt text — clipping is paint, so both states stay announced.
---

## Install

```bash
npx shadcn@latest add @blocks/before-after
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/before-after/` (`BeforeAfter.astro`,
`before-after.css`, `guards.ts`) into `src/components/blocks/before-after/`
and install the behavior package the skin imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order the component sheet relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro/MDX — import explicitly where used:

```mdx
import BeforeAfter from "../components/blocks/before-after/BeforeAfter.astro";

<BeforeAfter
  label="Reveal the redesigned dashboard"
  before={{
    src: "/img/dashboard-2019.png",
    alt: "The 2019 dashboard: a dense grid of unlabeled sparklines.",
    width: 1600,
    height: 1000,
    caption: "Twelve widgets, no hierarchy.",
  }}
  after={{
    src: "/img/dashboard-2025.png",
    alt: "The redesigned dashboard: three headline metrics over one chart.",
    width: 1600,
    height: 1000,
    caption: "Three numbers and the one chart that explains them.",
  }}
  caption="The same account, the same day, both designs."
/>
```

A vertical divider (the change reads top-to-bottom), a custom start, and
renamed states:

```mdx
<BeforeAfter
  label="Reveal the completed build"
  orientation="vertical"
  start={30}
  before={{ src: "/img/site-2021.jpg", alt: "…", width: 1200, height: 1600, label: "2021" }}
  after={{ src: "/img/site-2024.jpg", alt: "…", width: 1200, height: 1600, label: "2024" }}
/>
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one. The page template must also import the runtime once —
`<script>import "@blocks-md/core/behaviors/before-after";</script>`:

```html
<blocks-before-after class="blocks-before-after" data-blocks-part="before-after" style="--blocks-ba-t: 0.5;">
  <figure class="blocks-before-after__figure" data-blocks-part="before-after-figure">
    <div class="blocks-before-after__stage" data-blocks-part="before-after-stage">
      <img class="blocks-before-after__img blocks-before-after__img--before"
        src="/img/before.png" alt="Describe the before state." width="1600" height="1000" loading="lazy" />
      <span class="blocks-before-after__badge blocks-before-after__badge--before" aria-hidden="true">Before</span>
      <img class="blocks-before-after__img blocks-before-after__img--after"
        src="/img/after.png" alt="Describe the after state." width="1600" height="1000" loading="lazy" />
      <span class="blocks-before-after__badge blocks-before-after__badge--after" aria-hidden="true">After</span>
      <span class="blocks-before-after__seam" aria-hidden="true">
        <span class="blocks-before-after__knob"></span>
      </span>
      <input class="blocks-before-after__range" type="range" id="my-comparison-range"
        min="0" max="100" step="1" value="50" aria-valuetext="50% After, 50% Before" hidden />
    </div>
    <div class="blocks-before-after__control" hidden>
      <label class="blocks-before-after__label" for="my-comparison-range">Reveal the redesigned view</label>
      <span class="blocks-before-after__readout blocks-tabular" aria-hidden="true">50%</span>
    </div>
  </figure>
</blocks-before-after>
```

Wire the hand-written path into your build so a trimmed comparison refuses
to build (see Accessibility → build guards):

```ts
import { assertBeforeAfterMarkup } from '@/components/blocks/before-after/guards';

// wherever you load content, e.g. per collection entry:
assertBeforeAfterMarkup(entry.body, `src/content/posts/${entry.id}.md`);
```

No JavaScript, script blocked, script still in flight, print: the reader gets
the served document — the two pictures stacked, each with its state's name,
captions below. That is the same document two stacked figures would be, and
nothing about it is degraded. The range and label row are served `hidden`
(out of layout and the accessibility tree — a slider that does nothing must
not be offered) and are revealed only after the runtime attaches, when it
sets `data-blocks-ready`, the only attribute the stylesheet rearranges under.
Both `hidden` attributes are build-guarded on this path: lifting either one
ships a dead control to every reader whose script never arrives, and that is
invisible in the browser you tested in.

## Props

`<BeforeAfter>`:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `before` | `ComparisonImage` | — (required) | The first state; the divider retreats toward it. See the shape below. |
| `after` | `ComparisonImage` | — (required) | The second state, revealed from the start edge (left in LTR, right in RTL, top when vertical). |
| `label` | `string` | — (required) | The slider's accessible name and visible label. Say what moving it does ("Reveal the redesigned view"), not what it is. Blank fails the build. |
| `start` | `number` | `50` | The after state's revealed share at load, 0–100. Outside that range fails the build. |
| `caption` | `string` | `undefined` | Describes the whole comparison; rendered after both states' captions. |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | The divider's travel axis. Any other value fails the build (it would silently render horizontal). |
| `priority` | `boolean` | `false` | Loads BOTH images eagerly at high priority — a comparison needs both to be worth anything. Correct for at most one instance per page. |
| `strings` | `Partial<BeforeAfterStrings>` | English | Overrides for the state-name fallbacks and the valuetext/readout grammar. See below. |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-before-after>` root. |

`ComparisonImage` (both states):

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — (required) | The image file. |
| `alt` | `string` | — (required) | Both states are announced — clipping is paint, not removal — so both need real descriptions. **No decorative escape**; blank fails the build. |
| `width` / `height` | `number` | — (required) | Intrinsic pixel dimensions, not display sizes. Zero or missing fails the build; mismatched aspect ratios between the pair fail the build (1% tolerance). |
| `caption` | `string` | `undefined` | Shown under the comparison next to this state's name. |
| `label` | `string` | strings default | The state's short name — drawn on the picture and spoken as part of the slider's value ("2019", "Draft"). |

Strings surface (`BeforeAfterStrings` — every entry overridable via the
`strings` prop, the `strings` JSON attribute, or the element property; flat
`{placeholder}` templates so the grammar survives translation, never
concatenation):

| Key | English default | Notes |
| --- | --- | --- |
| `before` | `Before` | Fallback state name, used only when no badge text / `label` exists. |
| `after` | `After` | Fallback state name. |
| `onlyBefore` | `{before} only` | Spoken at the minimum — the reader is looking at one whole state. |
| `onlyAfter` | `{after} only` | Spoken at the maximum. |
| `split` | `{afterShare}% {after}, {beforeShare}% {before}` | Spoken between the ends; a divider is a split, so both shares are named. Reorder freely. |
| `readout` | `{value}%` | The visible, aria-hidden percentage readout. |

The state names themselves are **document text**: the runtime reads them
back from the badges on every repaint, so a translated document produces
translated announcements with no extra wiring — including in-browser machine
translation (Google Translate et al.), which rewrites the badge text after
load and is picked up at the next interaction. The `before`/`after` entries
are only the fallback for badge-less markup.

## Anatomy

Served (complete without JavaScript; ✚-marked parts are revealed or
repositioned only after enhancement):

```text
blocks-before-after[style=--blocks-ba-t]                data-blocks-part="before-after"
└── figure.blocks-before-after__figure                  data-blocks-part="before-after-figure"
    ├── div.blocks-before-after__stage                  data-blocks-part="before-after-stage"
    │   ├── img.blocks-before-after__img--before        data-blocks-part="before-after-image"
    │   ├── span.blocks-before-after__badge--before     data-blocks-part="before-after-badge"   (aria-hidden)
    │   ├── img.blocks-before-after__img--after         data-blocks-part="before-after-image"
    │   ├── span.blocks-before-after__badge--after      data-blocks-part="before-after-badge"   (aria-hidden)
    │   ├── ✚ span.blocks-before-after__seam            data-blocks-part="before-after-seam"    (aria-hidden; CSS-hidden until ready)
    │   │   └── span.blocks-before-after__knob          data-blocks-part="before-after-knob"
    │   │       └── svg.blocks-before-after__caret ×2
    │   └── ✚ input[type=range].blocks-before-after__range  data-blocks-part="before-after-range"  (served [hidden])
    ├── ✚ div.blocks-before-after__control              data-blocks-part="before-after-control" (served [hidden])
    │   ├── label.blocks-before-after__label            data-blocks-part="before-after-label"
    │   └── span.blocks-before-after__readout           data-blocks-part="before-after-readout" (aria-hidden)
    └── figcaption.blocks-before-after__captions        data-blocks-part="before-after-captions" (only when captions exist)
        └── p.blocks-before-after__caption              data-blocks-part="before-after-caption"
            └── span.blocks-before-after__state         data-blocks-part="before-after-state"
```

One unitless custom property, `--blocks-ba-t` (0–1), drives the after
image's clip, the divider's position, and the badges' fade — values derived
from one number cannot drift apart. The visible handle is drawn by the stage
at the divider's true position, decoupled from the range's thumb, because a
thumb's center travels from half a thumb in to half a thumb short of the far
end — a thumb painted as the handle could never show either state whole.

## Theming

Component-local knobs (set on `blocks-before-after` or any ancestor):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-ba-margin-block` | `var(--blocks-space-8)` | Block margin around the whole component; collapses with consumer flow margins. Set to `0` if your flow system owns spacing. |
| `--blocks-ba-grab` | `2.75rem` | The invisible thumb's width — the grab target. This is the only number WCAG 2.5.5's 44px applies to (44px at a 16px root). |
| `--blocks-ba-knob` | `2rem` | The drawn handle's diameter (decoration, not the target). |
| `--blocks-ba-caret-size` | `0.625rem` | The handle's caret glyph size. |
| `--blocks-ba-cursor` | `ew-resize` (`ns-resize` when vertical) | The pointer cursor over the comparison surface (the stretched range and its thumb). Set to `col-resize`, `grab`, etc. to match house style. |
| `--blocks-ba-radius` | `var(--blocks-radius-3)` | Image corner rounding. |
| `--blocks-ba-t` | set inline | The divider position, 0–1. Written by the runtime on every input — treat as read-only state, not a knob. |

Every themeable element carries a `data-blocks-part` attribute (see
Anatomy). Style by part, not by class:

```css
[data-blocks-part="before-after-badge"] {
  font-size: var(--blocks-fs-meta);
}

[data-blocks-part="before-after"] {
  --blocks-ba-radius: 0;
}
```

The badges are drawn in the case you wrote them in. They were uppercased by
CSS until DECISIONS 24 made casing a token — not because the audit caught
these badges, which it could not: they are `aria-hidden`, so they never
reached the accessibility tree at all. They changed for the half of that
argument that applies to every reader with eyes, which is that all-caps
flattens word shape at 11px. Casing is `--blocks-label-transform` (default `none`)
across the kit, and this component gives you one extra reason to leave it
alone: the runtime reads the state names out of the badges with `textContent`,
which is untransformed, so an uppercase setting has the slider announcing
"Before" while the picture says "BEFORE".

Global tokens consumed: `--blocks-ink` (the divider line; over a photograph
its 1px `--blocks-bg-ground` halo guarantees one of the two tones separates
— mutual contrast light 19.80:1 · dark 18.97:1), `--blocks-ink-2` (badges
14.55:1/12.95:1 on raised, caption state names 14.55:1/14.30:1 on ground),
`--blocks-ink-dim` (label 8.45:1/10.65:1), `--blocks-ink-faint` (readout
4.95:1/7.66:1 AA), `--blocks-bg-raised`, `--blocks-rule`/`-strong`,
`--blocks-focus`, plus spacing/type/radius/motion-composite tokens. All
ratios measured (WCAG 2.x relative luminance) and restated at the
consumption sites in `before-after.css`.

The neutral default palette moved the divider's own pair further apart
than the old one had it (19.80:1 / 18.97:1 against 17.43:1 / 16.93:1),
which is the direction a mark drawn over an arbitrary photograph wants.
The badges and the handle sit on `--blocks-bg-raised`, which equals the
page colour in light mode on shadcn's defaults — that costs them nothing,
because what separates a badge from the photograph under it is its own
opaque fill, not the plane's relationship to the page.

## Accessibility

**The architecture is the accessibility story.** The divider is a real
`<input type="range">` stretched invisibly over the whole picture — not a
div with pointer handlers — so arrow keys, Home/End, PageUp/PageDown, touch
press-and-drag begun anywhere on the image, the `<label>` association, the
focus ring, form/bfcache value restoration, and screen-reader value
announcement all come from the platform, with zero reimplementation to get
wrong. There is no pointer handling and no key handling anywhere in the
runtime.

**Semantics.** Served: a `<figure>` holding two images with alt text, each
followed by its (aria-hidden) state badge, then optional captions naming
each state in document text. Enhanced: the same, plus the revealed slider
named by a visible `<label>`. Both images stay in the accessibility tree in
both states — clipping is paint, so a screen reader user always gets two
descriptions, which is the two states a sighted reader gets.

**The value speaks as the split it is** (`aria-valuetext`): "62% After, 38%
Before" between the ends; at the ends, "Before only" / "After only" — named,
not counted, because the reader is looking at one whole state and "0%" is
true but useless. The served markup already carries the start value's text,
so the first announcement is never a bare number, and the skin and runtime
share one exported grammar function so they cannot drift.

**Keyboard** (all native; the platform maps keys to the visual orientation —
for the vertical variant, `writing-mode: vertical-lr` on the range makes the
browser itself run the slider vertically, and `aria-orientation="vertical"`
reports it):

| Key | Behavior |
| --- | --- |
| `Tab` / `Shift+Tab` | Focus the slider (the base.css focus ring wraps the whole picture — the correct indicator for a control that occupies the whole picture; the handle lights as a supplement). |
| Arrow keys | Move the divider by one step; the axis mapping is the browser's own for the range's orientation and directionality (see **Right-to-left**). |
| `Home` / `End` | Jump to "Before only" / "After only". |
| `PageUp` / `PageDown` | Larger steps, per the platform. |

**Right-to-left.** There is no key handling in this component, and that is what
makes RTL correct for free: the control is a real `<input type="range">`, and
the platform mirrors it — the track's start is its right-hand end and the value
grows leftward, with the arrow keys following. Verified in Chrome on a
`dir="rtl"` fixture: a click 25 % of the way across the track from the **left**
produced value 77, `ArrowRight` from 77 gave 76, and three `ArrowLeft`s gave 79.
The component's own state agrees, because `--blocks-ba-t` is a unitless share
that the stylesheet spends through logical properties, with the one exception
that has no logical form — `clip-path: inset()` takes physical offsets — which
is restated under `:dir(rtl)`. Measured at value 90 in RTL: the after image's
clip was `inset(0 0 0 10%)`, i.e. it filled 90 % of the picture measured from
the **right**, matching where the platform had put the thumb. The badges,
divider and readout are logical and mirror on their own. The `aria-valuetext`
grammar needs no change either: it names both shares ("90 % After, 10 % Before")
rather than a side, so it stays true whichever edge the after state grows from —
and the two state names are read from the badges' own document text on every
paint, so a translated page produces a translated announcement.

**Touch.** Press or drag anywhere on the picture — the transparent thumb is
`--blocks-ba-grab` (44px) wide by the image's full height. `touch-action:
pan-y` keeps vertical page scrolling working over a horizontal comparison
(`pan-x` for the vertical variant, which owns the vertical axis instead).

**Motion.** The divider has no transition at any setting — an eased divider
lags the finger dragging it, wrong for every reader. Divider position is
state, exempt from `--blocks-motion-scale` by conventions §3's own rule
(reduced motion removes travel, never state); the only transitions (handle
focus tint) compose from tokens the kit centrally zeroes.

**Build guards** (errors, not warnings — each names the component, the
offending value, and the fix): blank `label`; blank/missing `alt` on either
state (no decorative escape); missing or zero `width`/`height`; a pair whose
aspect ratios differ by more than 1% (superimposed mismatched shapes read as
a fake difference between the states — the component's worst failure mode);
`start` outside 0–100; an unrecognized `orientation`.

**On the hand-written path**, `assertBeforeAfterMarkup(body, file)` refuses
the same set from the served markup — a missing state image or modifier
class, blank/missing `alt`, missing or non-integer dimensions, the 1%
shape-drift rule, a missing or unnamed `<input type="range">`, a `<label>`
pointing at nothing, a rescaled `min`/`max`, a missing `aria-valuetext`, and
a range or control row served without `hidden`. Run it over your content
bodies (see Usage); in `"mdx"` mode it refuses hand-written comparison
markup outright, because MDX passes literal HTML through as JSX where none
of these checks would run.

**Runtime bail-outs**: a missing range, control row, or label (or a label
with no text) makes the runtime refuse to enhance, leaving the served
stacked document — complete and correct — rather than revealing an unnamed
slider.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

Note: vertical range interaction via `writing-mode` shipped in Chromium 129,
Firefox 132, and Safari 18.2-era engines; older engines degrade to
horizontal key semantics on the vertical picture (value, valuetext, and
divider stay correct). `:dir(rtl)` (the clip flip) predates all of those.

## Anti-patterns

- **Do not replace the range with pointer handlers on a div.** Every
  capability listed above — keys, AT announcement, touch drag, label, focus,
  value restoration — comes from the input. A hand-rolled divider
  reimplements all of it, and reimplements most of it badly. This is the one
  decision the component is built around.
- **Do not add a transition to the clip or the seam** to make dragging feel
  "smoother". An eased divider trails the finger and the arrow key; the
  same-frame tracking is the feature. There is nothing here for reduced
  motion to reduce, by design.
- **Do not skip or empty either `alt`.** Both images are announced in both
  states (clipping is paint), so a missing description gives a screen reader
  user one state of a two-state comparison. The build guard refuses it, with
  no decorative escape.
- **Do not compare images with different aspect ratios.** Superimposed, the
  mismatch does not read as a layout bug — it reads as a real difference
  between the states, which makes the page lie about the thing it documents.
  The guard's 1% tolerance forgives export rounding only.
- **Do not set `display` on `.blocks-before-after__range` or
  `.blocks-before-after__control` in your own (unlayered) CSS.** They are
  served `[hidden]`; the kit restates that at (0,3,0) inside its layer, but
  an unlayered consumer rule beats every layered one by the cascade
  contract — a tidy `display: block` reveals a control that does nothing.
- **Do not write the label as a noun** (`label="Comparison slider"`). It is
  the slider's accessible name; say what moving it does: "Reveal the
  redesigned view".
- **Do not set `priority` on more than one comparison per page.** It loads
  four images eagerly at high priority; used twice it delays the one
  comparison that is actually above the fold.
- **Do not choose `orientation="vertical"` for a tall image in a scrolling
  page without weighing the trade**: the control owns the vertical gesture
  axis over the picture (`touch-action: pan-x`), so a reader swiping up the
  page through a full-width vertical comparison is moving the divider, not
  the page. Horizontal comparisons keep vertical panning free, which is why
  they are the default.
