---
name: table-of-contents
title: Table of contents
description: The section list for a long read — a plain list of working anchors as served, a scrollspy-marked rail once the runtime attaches, and a sticky "On this page" disclosure where the room runs out. Takes headings as plain {slug, text, depth} data.
category: navigation
a11y_summary: A named navigation landmark whose accessible name is its visible label; one row and only one row carries aria-current="location", written by the runtime and selected on by the stylesheet so the marker and the announcement are the same condition; clicking a row moves focus to the heading, not just the viewport; deeper levels are real nested lists, never indentation alone.
---

## Install

```bash
npx shadcn@latest add @blocks/table-of-contents
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/table-of-contents/`
(`TableOfContents.astro`, `TableOfContentsList.astro`, `table-of-contents.css`,
`guards.ts`) into `src/components/blocks/table-of-contents/` and install
the package the behavior ships in:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site — it declares the cascade
layer order `table-of-contents.css` relies on:

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro, in a page template that renders markdown. `headings` is whatever
your pipeline produced; Astro's markdown render hands you exactly this
shape:

```astro
---
import TableOfContents from "../components/blocks/table-of-contents/TableOfContents.astro";

const { Content, headings } = await post.render();
---

<article class="blocks-table-of-contents-column">
  <TableOfContents headings={headings} />
  <Content />
</article>
```

That is the whole integration. `blocks-table-of-contents-column` on the element that
holds both the list and the headings is the [column
contract](#the-column-contract); without it the list stays in flow at
every width, which is a complete layout rather than a broken one.

**Two levels, and a heading label** so heading navigation can find the
list at all:

```astro
<TableOfContents
  headings={headings}
  minDepth={2}
  maxDepth={3}
  labelAs="heading"
  headingLevel={2}
/>
```

**The compact variant** — a sticky "On this page" bar that opens into a
capped, scrollable panel. Useful on its own for narrow-first sites, and
the natural choice for a template that has no margin to pin a rail in:

```astro
<TableOfContents headings={headings} variant="disclosure" />
```

**Plain data from anywhere.** The prop type is the kit's, not a
framework's, so a CMS query or a hand-assembled list works the same way:

```astro
<TableOfContents
  headings={[
    { slug: "brief", text: "The brief", depth: 2 },
    { slug: "approach", text: "Approach", depth: 2 },
    { slug: "result", text: "What shipped", depth: 2 },
  ]}
/>
```

**Hand-written HTML** for a template that renders no components. The
element is plain HTML and the markup below is character-for-character
what the component emits; add the runtime once per page:

```html
<blocks-table-of-contents class="blocks-table-of-contents blocks-table-of-contents--rail blocks-table-of-contents--pin-76" data-blocks-part="table-of-contents">
  <nav
    class="blocks-table-of-contents__panel"
    data-blocks-part="table-of-contents-panel"
    id="contents"
    aria-labelledby="contents-label"
    data-blocks-table-of-contents-scroll
  >
    <p class="blocks-table-of-contents__label" data-blocks-part="table-of-contents-label" id="contents-label">On this page</p>
    <ol class="blocks-table-of-contents__list" role="list" data-blocks-part="table-of-contents-list">
      <li class="blocks-table-of-contents__item" data-blocks-part="table-of-contents-item">
        <a
          class="blocks-table-of-contents__link"
          data-blocks-part="table-of-contents-link"
          href="#the-brief"
          data-blocks-table-of-contents-target="the-brief"
        >
          <span class="blocks-table-of-contents__index blocks-tabular" data-blocks-part="table-of-contents-index" aria-hidden="true">01</span>The brief
        </a>
      </li>
      <!-- … -->
    </ol>
  </nav>
</blocks-table-of-contents>

<script type="module">
  import "@blocks-md/core/behaviors/table-of-contents";
</script>
```

Hand-written markup gets no build guards. The component path is the one
that refuses a blank slug, a duplicate, or a depth that is not a heading
level.

**Coming in Wave 4**: `@blocks-md/rehype` will extract `{ slug, text,
depth }` from the pipeline itself, for stacks that do not hand it to you.
The prop shape above is already that shape, so nothing about this
component changes when it lands.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `headings` | `{ slug, text, depth }[]` | — | Required, in document order. `slug` is the heading element's id **verbatim** — no leading `#`, no whitespace. Blank slugs, duplicate slugs, blank text, and depths outside 1–6 all fail the build. |
| `label` | `string` | `"On this page"` | The visible label **and** the landmark's accessible name — one string, so the two can never disagree. Blank fails the build. This is the component's entire human-readable string surface. |
| `labelAs` | `"p" \| "heading"` | `"p"` | `"heading"` renders an `<h2>`–`<h6>` so heading navigation finds the list. The kit styles the two identically — the level is a decision about the document outline, not about type size — but an unlayered heading rule on your site wins over that; see [the label and your heading styles](#the-label-and-your-heading-styles). |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `2` | Only with `labelAs="heading"` — passing it with the paragraph label fails the build rather than doing nothing. |
| `minDepth` | `number` | `2` | The shallowest heading level to list. |
| `maxDepth` | `number` | `2` | The deepest. The default is one level: an h3 under an h2 is usually detail inside an argument, and listing them turns a five-line orientation aid into a second document. Raise it and deeper levels render as real nested lists. |
| `minimum` | `number` | `3` | Sections required before the list renders at all. Below it the component renders **nothing** — a contents list over two entries is furniture. |
| `variant` | `"rail" \| "disclosure"` | `"rail"` | The layout. They are alternatives, never layered — see [Anti-patterns](#anti-patterns). |
| `pin` | `"76rem" \| "64rem" \| "never"` | `"76rem"` (`"never"` for the disclosure variant) | Which breakpoint the rail pins at. `pin` with `variant="disclosure"` fails the build. |
| `history` | `"push" \| "hash" \| "none"` | `"push"` | How a chosen section is written into session history. See [History modes](#history-modes) — the default fires **no** `hashchange`. |
| `numbered` | `boolean` | `true` | The decorative index column (`01`, `02`) on the top level. |
| `open` | `boolean` | `false` | Serve the disclosure variant's panel expanded. Fails the build on the rail variant. |
| `id` | `string` | per-instance | The nav's id, for consumers who link to it. |
| `class` | `string` | — | Extra classes on the root. |

### Strings

There is one human-readable string in this component — `label` — and it
is rendered as visible document text, not an `aria-label`, so it is
translated by the same pass that translates the page (conventions §5,
§6). Every other word in the widget is the document's own heading text.
There is no announcement, no fallback name, and no key hint, so there is
nothing else for a translator to override.

### History modes

`history.pushState` **does not fire `hashchange`**. It does not fire
`popstate` either. So a consumer whose own code listens for hash
navigation — an SPA router, an analytics hook, a highlight-the-target
script — hears nothing when a reader uses the default mode. That is a
platform fact, not something the component can paper over from the
inside, so it is a fork in the API:

| `history` | URL | Scroll | Focus | `hashchange` | `:target` |
| --- | --- | --- | --- | --- | --- |
| `"push"` (default) | `pushState`, copyable, Back undoes the jump | the kit's, smooth unless the reader prefers reduced motion (read live, per click) | moved to the heading by the runtime | **no** | **not updated** — and a target matched by an earlier real fragment navigation stays matched |
| `"hash"` | `location.hash`, copyable, Back undoes the jump | the platform's own fragment navigation — instant unless the document sets `scroll-behavior` | moved to the heading by the platform (the runtime makes it focusable) | **yes** | updated by the platform |
| `"none"` | untouched | the kit's, as above | moved by the runtime | no | untouched |

In `hash` mode the runtime does not intercept the click at all: the
anchor does what an anchor does. That is why the mode is honest about
firing the event — nothing is synthesized. The trade is the scroll, which
belongs to the browser there.

**`:target` is the column people get caught by**, because the default
mode leaves it *stale* rather than empty: `pushState` does not run the
platform's fragment-navigation steps, so a heading matched by an earlier
real fragment navigation keeps matching `:target` while the URL says
something else entirely. That is not only a third-party concern — the
kit's own [annotated-image](./annotated-image.md) paints a `:target`
highlight, so a page combining the two under `history="push"` lights the
wrong element. If anything on your page is keyed on `:target`, use
`history="hash"`.

There is deliberately no fourth mode that pushes state and then
dispatches a synthetic `HashChangeEvent`. A synthesized platform event
tells listeners the user agent did something it did not do.

### The column contract

The pinned rail is positioned against the reading column, which is an
element this component does not render and cannot name. So the consumer
marks it, and the TOC is a **direct child** of the marked element:

```html
<article class="blocks-table-of-contents-column">
  <blocks-table-of-contents class="blocks-table-of-contents blocks-table-of-contents--rail blocks-table-of-contents--pin-76">…</blocks-table-of-contents>
  <h2 id="the-brief">The brief</h2>
  …
</article>
```

Break the contract — forget the class, wrap the TOC in a `<div>` — and
the pinned rules never match: the list stays in flow at every width,
which is a complete and correct layout. Fail soft, like the figure
component's container contract.

**The breakpoint is arithmetic, and it is arithmetic you have to check**,
because a kit cannot know your shell:

```text
column + gap + rail + 2 × gutter  ≤  breakpoint

pin="76rem"   46 + 2.5 + 13 + 5   = 66.5rem ≤ 76rem   ✓ 9.5rem of slack
pin="64rem"   46 + 2   + 10 + 5   = 63rem   ≤ 64rem   ✓ with --blocks-table-of-contents-rail: 10rem
                                                        and --blocks-table-of-contents-gap: 2rem
```

The `64rem` class does **not** fit the default 13rem rail (66.5 > 64) —
narrow the rail with the tokens, or copy the media block in
`table-of-contents.css` and change the literal. Breakpoints cannot be
custom properties (conventions §2), and the stylesheet is source you own.

### The end sentinel

A last section short enough that its heading never reaches the reading
line before the document runs out of scroll would be permanently
unreachable, and the rail would strand a reader on the second-to-last row
while they read the last one. A one-pixel marker at the bottom of the
reading region fixes it: seeing it means the article is genuinely behind
you.

**It fires only in that case.** Three guards decide whether seeing the
sentinel forces the last row: some section has to have started, the
document has to actually scroll, and the last heading has to be one that
can *never* reach the reading line — computed, not guessed
(`headingOffset > (scrollHeight − innerHeight) + 0.25 × innerHeight`, and
recomputed on resize). On an ordinary page whose last heading does reach
the reading line the sentinel changes nothing at all, and the marker is
the monotonic run's answer for the whole read.

The runtime **creates one for you** as the last child of the deepest
element containing every heading, so most consumers do nothing. Place
your own when you want it somewhere else — below a prev/next pair, above
a comments section:

```html
<div data-blocks-table-of-contents-end></div>
```

The runtime uses the first sentinel that **follows** its own last
heading, so a page with two contents lists never hands the second one the
first article's marker.

Where you put it decides how early the last row takes the marker *in the
terminal case*: the sentinel is a claim that the article is behind the
reader, so on a page with a prev/next pair or a comments section below
the prose, put it below *those*.

**One layout the runtime will not guess at.** The created sentinel is a
real element, and in a flex or grid reading column an extra child is an
extra item or track — the container's own `row-gap` goes in ahead of it,
which no margin on the marker can cancel, and the page grows by one gap
the moment the script runs. So the runtime looks for a box that appends
for free (descending into last children until it finds one), and when
there is none it creates nothing and prints a console note asking for an
explicit `[data-blocks-table-of-contents-end]`. If your reading region is a `flex` or
`grid` column with a gap, place the sentinel yourself and it costs
nothing.

## Anatomy

Rail variant (the served HTML, in full):

```text
blocks-table-of-contents
  .blocks-table-of-contents.blocks-table-of-contents--rail.blocks-table-of-contents--pin-76
                                             data-blocks-part="table-of-contents"
└── nav.blocks-table-of-contents__panel[aria-labelledby][data-blocks-table-of-contents-scroll]
                                             data-blocks-part="table-of-contents-panel"
    ├── p|h2-h6.blocks-table-of-contents__label#…-label
    │                                        data-blocks-part="table-of-contents-label"
    └── ol.blocks-table-of-contents__list[role=list]
                                             data-blocks-part="table-of-contents-list"
        └── li.blocks-table-of-contents__item
                                             data-blocks-part="table-of-contents-item"
            ├── a.blocks-table-of-contents__link[href="#slug"][data-blocks-table-of-contents-target="slug"]
            │                                data-blocks-part="table-of-contents-link"
            │   ├── span.blocks-table-of-contents__index[aria-hidden]
            │   │                            data-blocks-part="table-of-contents-index"
            │   └── (the heading's text, as a bare text node)
            └── ol.blocks-table-of-contents__list      (only when maxDepth > minDepth)
```

Disclosure variant — the landmark **wraps** the `<details>`, so landmark
navigation finds the list whether the panel is open or closed:

```text
blocks-table-of-contents
  .blocks-table-of-contents.blocks-table-of-contents--disclosure
                                             data-blocks-part="table-of-contents"
└── nav.blocks-table-of-contents__panel[aria-labelledby]
                                             data-blocks-part="table-of-contents-panel"
    └── details.blocks-table-of-contents__disclosure
                                             data-blocks-part="table-of-contents-disclosure"
        ├── summary.blocks-table-of-contents__summary
        │                                    data-blocks-part="table-of-contents-summary"
        │   └── p|h2-h6.blocks-table-of-contents__label#…-label
        │                                    data-blocks-part="table-of-contents-label"
        └── div.blocks-table-of-contents__body[data-blocks-table-of-contents-scroll]
                                             data-blocks-part="table-of-contents-body"
            └── ol.blocks-table-of-contents__list … (as above)
```

Written by the runtime, and by nothing else:

| Written on | What | When |
| --- | --- | --- |
| the root | `data-blocks-ready` | once every observer is attached |
| the current row | `aria-current="location"` | as the reader crosses the reading line |
| every listed heading | `tabindex="-1"` | at attach, so a chosen row can move focus (and so the platform's own fragment navigation does in `hash` mode) |
| every listed heading | `data-blocks-table-of-contents-heading` | at attach; the stylesheet's scroll-margin rule selects it |
| the reading region | `<div data-blocks-table-of-contents-end>` | at attach, when the consumer placed none *and* there is a box it can be appended to for free — see [The end sentinel](#the-end-sentinel) |

`disconnectedCallback` removes all five — and only the ones this instance
added — so a view-transition router moves a served-complete component.

## Theming

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-table-of-contents-margin-block` | `var(--blocks-space-10)` | Block margin on the root in the flow layout. Collapses with consumer flow margins; set to `0` if your flow system uses padding or gap. |
| `--blocks-table-of-contents-rail` | `13rem` | The pinned rail's width. Feeds the breakpoint arithmetic above. |
| `--blocks-table-of-contents-gap` | `var(--blocks-space-10)` | The gap between the reading column and the rail. |
| `--blocks-table-of-contents-pin-top` | `var(--blocks-space-10)` | The pinned panel's sticky offset from the top of the viewport. |
| `--blocks-table-of-contents-row-pad` | `var(--blocks-space-2)` (rail) · `var(--blocks-space-3)` (disclosure) | Row padding, which is the target-size knob. See the arithmetic in [Accessibility](#accessibility) before lowering it. |
| `--blocks-table-of-contents-index-size` | `var(--blocks-space-4)` | Minimum width of the ordinal gutter. A `min-inline-size`, so a three-digit ordinal grows it rather than being clipped. |
| `--blocks-table-of-contents-indent` | ordinal gutter + `var(--blocks-space-3)` | Indentation per nested level. Defaults to the ordinal gutter plus the row's gap, which lands a child row's label exactly on its parent's label — a sub-section reads as sitting under the title it belongs to rather than under its number. Set it to a flat value if you would rather the levels step by a fixed amount. |
| `--blocks-table-of-contents-mark` | `2px` | The current-row marker's width. |
| `--blocks-table-of-contents-mark-gutter` | `var(--blocks-space-3)` | The strip at the inline start of every row (and of the label) that the marker bar is drawn in. It is inside the row's box on purpose — see [Accessibility](#accessibility). Setting it to `0` puts the bar under the text. |
| `--blocks-table-of-contents-summary-min` | `2.75rem` | The disclosure summary's minimum row height — 44px at a 16px root, and the reason that control clears WCAG 2.5.5. See [Target sizes](#target-sizes) before lowering it. |
| `--blocks-table-of-contents-scroll-margin` | `var(--blocks-space-8)` | How far below the viewport top a chosen heading lands. **Ceiling: 25svh** — above that the heading lands below the reading line and the row you just chose refuses to mark itself. |
| `--blocks-table-of-contents-sticky-top` | `0px` | The disclosure bar's sticky offset. Raise it to clear a sticky site header. |
| `--blocks-table-of-contents-sticky-z` | `20` | The disclosure bar's stacking index, for articles with positioned media in them. |
| `--blocks-table-of-contents-panel-max` | `60svh` | The open disclosure panel's height cap; it scrolls past that. |
| `--blocks-table-of-contents-reveal` | `var(--blocks-transition-base)` | The disclosure panel's open/close transition — a duration/easing composite, collapsed centrally under reduced motion. |
| `--blocks-table-of-contents-caret` | `0.5rem` | The disclosure caret's size. |

Style by part:

```css
[data-blocks-part="table-of-contents-label"] {
  font-size: var(--blocks-fs-small);
}

[data-blocks-part="table-of-contents-link"][aria-current="location"] {
  font-weight: var(--blocks-weight-medium);
}
```

The label is set in your own case. It was uppercased by CSS until the
accessibility-tree audit read it back as "ON THIS PAGE" — the transform
changes the text Chrome computes names from, and this element is the
landmark's `aria-labelledby` target, so it was renaming the landmark too.
Casing is `--blocks-label-transform` (default `none`) across the kit; setting
it here restores the presentation and the cost with it.

Global tokens consumed, with the ratios they were measured at (WCAG 2.x
relative luminance, computed for both themes, restated at each
consumption site in `table-of-contents.css`):

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `--blocks-ink-dim` | label, row at rest | 8.45:1 ground · 8.45:1 raised | 10.65:1 · 9.65:1 |
| `--blocks-ink` | row hovered, row current | 19.80:1 · 19.80:1 | 18.97:1 · 17.18:1 |
| `--blocks-ink-faint` | index number | 4.95:1 · 4.95:1 | 7.66:1 · 6.94:1 |
| `--blocks-accent` | current index + marker bar | 17.93:1 · 17.93:1 | 15.72:1 · 14.23:1 |
| `--blocks-rule` | the disclosure bar's edge | 1.26:1 (non-informational) | 1.14:1 on raised |
| `--blocks-bg-raised` | the disclosure panel's plane | — | — |

The light column repeats itself because it should: on shadcn's default
palette `--card` equals `--background`, so the raised plane and the page
are the same white and every ink measures the same against both. The
disclosure panel still occludes the prose behind it — an opaque white over
white text hides that text — but its bottom hairline is the whole of its
visible edge in light mode. If your theme wants that bar to read as a
lifted surface, give `--card` a tint or the bar a stronger edge; the
component reads both from your variables.

**The current-section marker is a shape, and that is what the neutral
default relies on.** The bar in the row's gutter is absent from every
other row, which is the WCAG 1.4.1 channel. The two colour channels moved
in opposite directions under the re-theme and both were re-measured: the
index's lift from `--blocks-ink-faint` to `--blocks-accent` is now a
3.62:1 (light) / 2.05:1 (dark) luminance step where the old violet gave
1.59:1 / 1.58:1 — a hue change with almost no luminance in it — so that
signal got stronger for a reader who separates no hues. What went is the
index reading as a *different colour* from its row: `--blocks-accent` is
1.10:1 (light) / 1.21:1 (dark) against `--blocks-ink`, so a current row is
one tone throughout. Nothing depended on that difference.

**If your site has an unlayered link policy, it wins — by design.** A
rule like `article a { color: inherit; text-decoration: underline }` beats
every layered rule in the kit (conventions §2: a consumer's prose system
is supposed to win). Applied to a contents rail it paints every row in
full ink and underlines it, which erases the rest state and leaves every
row looking current. One rule opts the list out:

```css
.blocks-table-of-contents__link {
  color: revert-layer;
  text-decoration: revert-layer;
}
```

`revert-layer` in an unlayered declaration rolls the value back to the
last layer of the same origin — the component's own — so you keep your
prose policy everywhere else.

### The label and your heading styles

The same cascade fact applies to `labelAs="heading"`, and it is worth
stating plainly because the prop's whole point is that the level should
not change how the label looks: **the kit styles the `<p>` and the
heading identically, and any unlayered heading rule on your site beats
both.** A bare `h3 { font-size: 1.75rem; margin-block-start: 2.5rem }` —
the sort every prose stylesheet has — turns "On this page" into a
two-line 28px heading inside a 13rem rail. That is the cascade contract
working as designed (conventions §2: your type system wins), not a bug,
but it is not what you asked for either. The same one-rule opt-out:

```css
.blocks-table-of-contents__label {
  font: revert-layer;
  margin: revert-layer;
  color: revert-layer;
  letter-spacing: revert-layer;
  text-transform: revert-layer;
}
```

Or scope your heading rule so it never reaches the component
(`.prose > h3`, `h3:not(.blocks-table-of-contents__label)`). Either way the heading
keeps its level, which is the part assistive technology reads.

## Accessibility

**A landmark with a name, and the name is the visible label.** The
`<nav>` is named by `aria-labelledby` pointing at the label element, so
the announced name and the printed one are the same string and cannot
drift. Give a page more than one navigation landmark and this is what
tells them apart in the landmark rotor.

**The label can be a heading** (`labelAs="heading"`), which is how most
screen-reader users actually find things: heading navigation is the most
used rotor there is, and a contents list labelled with a `<p>` is
invisible to it. It renders at the level you name and looks identical to
the paragraph form, because the level is a structural decision rather
than a request for bigger text.

**No `aria-current` before enhancement, and that is correct.** The served
HTML has no current-section marker of any kind: before the runtime
attaches, nothing is watching the scroll position, and a served "you are
here" would be a claim nothing had checked. What a reader with no
JavaScript gets is the complete list of working anchors — every row
navigates, the URL updates, Back works. What they do not get is the
marker and the focus move. Nothing is hidden and nothing is inert.

**One row is current, and the marker and the announcement are the same
condition.** The runtime writes `aria-current="location"` (not `"page"`:
these point inside the document being read) on exactly one row, and the
stylesheet paints the marker by selecting that attribute — so a painted
marker without the attribute is unrepresentable. `location` is recomputed
from every observed heading on each callback and applied once, which is
what makes two marked rows impossible rather than unlikely.

**Three signals, only one of which is colour** (WCAG 1.4.1): the row's
text colour lifts, the index number takes the accent, and a bar appears
beside the row — a shape that is absent from every other row. Convert the
page to greyscale and the bar is still there or still not there.

The bar is drawn **inside the row's own box**, in a gutter every row
reserves for it (`--blocks-table-of-contents-mark-gutter`, 12px). It used to hang past
the row's inline start instead, which put it outside the component's box
in the flow layout — where any ancestor with `overflow: hidden` clipped
it and left the current row distinguished by colour alone. A shape
channel a consumer's unrelated container can delete is not a second
channel.

**Clicking a row moves focus, not just the viewport.** A heading is not
focusable on its own, so the runtime gives every listed heading
`tabindex="-1"`; the click handler then scrolls and calls
`focus({ preventScroll: true })`. Without it a keyboard reader activates
a row, the page scrolls, and their focus is still up in the list — the
next Tab takes them to the second row rather than into the section they
chose. In `hash` mode the platform does this itself, for the same reason:
the target is focusable.

**Deeper levels are real nested lists.** Indentation is a visual channel
and nothing else; a flat list with padding announces "list of nine items"
and loses the fact that four of them are inside the second (WCAG 1.3.1).
A skipped level (an h2 followed by an h4) nests one level, which is what
the document meant.

**Reduced motion is read live, never cached** (conventions §3): both the
click scroll and the rail's own reveal check `matchMedia` at the moment
they run, so a reader who flips the setting mid-session is honoured on
the very next click with no reload. The disclosure panel's reveal is
composed from motion tokens, which `tokens.css` collapses centrally — the
component carries no `prefers-reduced-motion` query of its own.

**No live region, deliberately.** A scrollspy fires on every scroll
gesture; a polite announcement per section boundary would talk over a
reader who is simply reading. `aria-current` is a property of the row —
it is there when the reader arrives, and it interrupts nothing on the
way.

### Target sizes

Computed, not assumed (conventions §5), at a 16px root:

```text
rail        15px × 1.5 line-height = 22.5px  + 8px + 8px   = 38.5px   ≥ 36px floor
disclosure  15px × 1.5 line-height = 22.5px  + 12px + 12px = 46.5px   ≥ 44px ideal
summary     11px × 1.5 line-height = 16.5px  + 12px + 12px = 40.5px   → floored to 44px
```

The summary's content is the **label**, at `--blocks-fs-micro` (11px),
not a row at body size — so its padding alone lands at 40.5px, which
clears the kit's 36px floor and WCAG 2.5.8 but not the 44px of 2.5.5.
Since it is the one control a thumb operates, and a mis-tap there costs
the reader their place on the page, the row carries
`min-block-size: var(--blocks-table-of-contents-summary-min, 2.75rem)` — 44px at a 16px
root, rising with the reader's own font size — and centres the label in
it. A taller label (a translation that wraps, your own heading styles)
grows the row past the floor rather than being clipped by it.

Rows are full-width and contiguous, so WCAG 2.5.8's spacing clause is
satisfied on its own terms too: adjacent row centres are 38.5px apart, so
the 24px-diameter circles centred on two neighbouring targets never
intersect.

### Keyboard

Everything here is the platform's. The component adds no key handling
except one Escape.

| Key | Result |
| --- | --- |
| `Tab` / `Shift+Tab` | Moves through the rows — they are ordinary links, in document order. |
| `Enter` | Follows the row: scrolls to the section **and** moves focus to its heading. |
| `Space` | Scrolls the page, as it does anywhere else. The rows are links, not buttons. |
| `Enter` / `Space` on the summary | Opens and closes the compact panel (native `<details>`). |
| `Esc` | Closes the compact panel, with focus returned to the summary first — never dropped on `<body>`. |
| `Cmd/Ctrl/Shift/Alt` + click | Passed straight through to the browser: new tab, new window, download. |

### What the build guards enforce

Accessibility invariants are build errors with corrective messages
(conventions §8), and every one of these renders a page that looks fine
in a diff:

- **a blank `slug`** — renders `href="#"`, which scrolls to the top of
  the page and reads as broken rather than absent. (A slugger returns
  `""` for a heading that is entirely punctuation or emoji.)
- **a duplicate `slug`** — two rows racing for one heading: the second is
  unreachable and the scrollspy marks one row for both sections.
- **a `slug` with a leading `#` or whitespace** — a fragment passed where
  an id was wanted.
- **blank `text`** — a link with no accessible name.
- **a `depth` outside 1–6**, `minDepth` above `maxDepth`, `minimum` below
  1 — ranges that select nothing.

Those four row rules — slug, duplicate, fragment, text — are checked over
the headings the **depth range actually selects**, not over everything
you hand in. A `#### 🎉` in the markdown of a page listing h2s slugs to
`""` and is filtered out before it is anything; failing the build over a
row that will not exist would only teach you to route around the guard.
Shape rules (`headings` is an array of records, every `depth` is a
heading level) do apply to every entry, because the range filters on
them.
- **a blank `label`** — an unnamed navigation landmark on a page that
  usually has three.
- **`headingLevel` without `labelAs="heading"`**, **`pin` with
  `variant="disclosure"`**, **`open` with `variant="rail"`** — settings
  that would read as decisions and do nothing.
- **an unrecognized `variant`, `pin`, or `history`** — a typo that would
  silently fall back to the default.

One defect a build cannot see: whether the ids in the rendered page
actually match the slugs you passed. A guard sees the data; only the
running page sees the document. The runtime covers that half with a
console note naming the missing id.

### Support matrix

Do not claim support until a human has verified the named pairing
(AGENTS.md).

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

Verified in a browser (not assistive technology): the served HTML, the
runtime's attach and restore, the monotonic-run marking including a
single-frame `Home` jump, focus movement on click in all three history
modes, `hashchange` firing in `hash` mode and not in `push`, the pinned
geometry, the disclosure's sticky/cap/reveal behaviour, Escape returning
focus to the summary, and two instances on one page staying independent.

Re-measured in Chrome at 1400×900 and 820×900 after the end-sentinel fix
(dev server, both instances reporting `data-blocks-ready`):

- the marked row equals the section under the reading line at twelve
  scroll positions across both articles, and after clicking a row, in
  both sentinel paths (explicit and auto-created);
- the terminal case still fires where it should: with the document ending
  just below the last heading, that heading sat at 620px against a 225px
  reading line — unreachable — and the last row took the marker;
- the created sentinel adds **0px** to a flex reading column with
  `row-gap: 24px` (it was one whole gap before), and a grid region with no
  appendable box creates nothing and prints the console note instead;
- the current-row marker paints at the component's own inline edge in the
  flow layout, not 12px outside it;
- the disclosure summary measures 44px, and the heading label renders at
  the paragraph label's size once the documented `revert-layer` rule is
  in place.

## Anti-patterns

- **Do not render both variants on one page** to get "a rail on desktop
  and a bar on mobile". That is two contents lists: two entries in the
  landmark rotor, two lists in the accessibility tree, and one of them
  always lying about the current section for readers of the other. The
  rail variant already answers both widths — it is in flow below the pin
  breakpoint and lifted above it, with one DOM instance.
- **Do not set `--blocks-table-of-contents-scroll-margin` above a quarter of the
  viewport.** A chosen heading would land below the scrollspy's reading
  line, and the row the reader just clicked would refuse to mark itself.
- **Do not listen for `hashchange` — or style `:target` — with the default
  `history="push"`.** `pushState` fires neither `hashchange` nor
  `popstate`, and it does not update the document's target element: a
  `:target` rule keeps pointing at whatever an earlier real fragment
  navigation matched, which is worse than pointing at nothing. Use
  `history="hash"` if your code (or another component on the page) needs
  either.
- **Do not assume a row into collapsed content is a special case you have
  to avoid.** It is not: a row whose heading sits inside a hidden tab
  panel (`hidden="until-found"`) or a closed `<details>` reveals it on
  click, in every history mode. The runtime runs the platform's own two
  reveal algorithms before it scrolls — `beforematch` then drop `hidden`,
  and set `open` — so a tab set follows the reveal into its own state
  machine exactly as it does for find-in-page. What you should NOT do is
  reproduce this yourself by calling `preventDefault()` on the rows from
  your own click handler and scrolling: `pushState` is not a navigation,
  so nothing reveals, `scrollIntoView` has nowhere to go, `focus()` on
  skipped contents is a no-op, and the address bar ends up naming a
  section that is not on screen.
  The pinned rules require a direct child of `.blocks-table-of-contents-column`; a
  wrapper silently fails soft to the flow layout.
- **Do not give an ancestor `overflow: hidden`** and expect the pinned
  panel or the disclosure bar to stick. `position: sticky` cannot escape
  a clipped ancestor — this is the most common "sticky doesn't work"
  cause and it is not something a component can fix from the inside.
- **Do not list every heading level because you can.** `maxDepth={6}` on
  a long reference page produces a second document in the margin. The
  default is one level for a reason: the list is an orientation aid.
- **Do not use `labelAs="heading"` on the disclosure variant expecting
  the heading rotor to find it.** A heading is legal inside a `<summary>`
  (the summary's content model allows one heading element), but assistive
  technology generally flattens the content of a button into its
  name — so the heading may not appear in the rotor at all. If heading
  discovery matters more than the compact bar, use the rail variant.
- **Do not point rows at ids the page does not render.** The build
  validates the data, not the document; a stale slug is a link that goes
  nowhere and a row that can never be current. The runtime's console note
  is the only warning you get.
- **Do not add a live region announcing the current section.** It fires
  on every scroll gesture and talks over the reader. If you want the
  section spoken, the reader is already in it — the heading they landed
  on said so.
- **Do not restyle the rows so the current one is distinguished by colour
  alone.** The marker bar is the shape channel; removing it leaves the
  state to hue (WCAG 1.4.1).
